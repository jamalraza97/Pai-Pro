import io
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models import MarkerRun, Order, Fabric, OrderPattern

router = APIRouter(prefix="/export", tags=["export"])


@router.get("/bom/{run_id}")
def export_bom(run_id: int, lang: str = "en", db: Session = Depends(get_db)):
    """Export Bill of Materials as a plain-text response."""
    run = db.query(MarkerRun).filter(MarkerRun.id == run_id).first()
    if not run:
        raise HTTPException(status_code=404, detail="Run not found")

    order = (
        db.query(Order)
        .options(joinedload(Order.order_patterns).joinedload(OrderPattern.pattern))
        .filter(Order.id == run.order_id)
        .first()
    )
    fabric = db.query(Fabric).filter(Fabric.id == order.fabric_id).first()

    net_m = run.total_length_cm / 100.0
    shrink = fabric.shrinkage_pct / 100.0
    shrink_m = net_m * shrink
    total_m = run.total_material_m
    waste_pct = round(100.0 - run.efficiency_pct, 2)

    if lang == "zh":
        lines = [
            "=" * 50,
            f"  订单：{order.name}",
            f"  批量：{order.batch_size} 件",
            "=" * 50,
            f"  面料：{fabric.name}（幅宽 {fabric.usable_width_cm} cm）",
            "",
            f"  净用料长度：       {net_m:.2f} 米",
            f"  + 缩水率 ({fabric.shrinkage_pct:.1f}%)：  + {shrink_m:.2f} 米",
            f"  ─────────────────────────────",
            f"  采购总量：         {total_m:.2f} 米",
            "",
            f"  面料利用率：       {run.efficiency_pct:.1f}%",
            f"  预估损耗：         {waste_pct:.1f}%",
            "=" * 50,
            "",
            "  纸样明细：",
        ]
        for op in order.order_patterns:
            qty = op.qty_override or op.pattern.qty_per_unit
            total_pcs = order.batch_size * qty
            lines.append(f"    {op.pattern.name_zh or op.pattern.name_en}  ×  {total_pcs} 片")
    else:
        lines = [
            "=" * 50,
            f"  Order: {order.name}",
            f"  Batch: {order.batch_size} units",
            "=" * 50,
            f"  Fabric: {fabric.name} ({fabric.usable_width_cm} cm wide)",
            "",
            f"  Net length required:  {net_m:.2f} m",
            f"  + Shrinkage ({fabric.shrinkage_pct:.1f}%):   + {shrink_m:.2f} m",
            f"  ─────────────────────────────",
            f"  Total to purchase:    {total_m:.2f} m",
            "",
            f"  Material efficiency:  {run.efficiency_pct:.1f}%",
            f"  Estimated waste:      {waste_pct:.1f}%",
            "=" * 50,
            "",
            "  Pattern breakdown:",
        ]
        for op in order.order_patterns:
            qty = op.qty_override or op.pattern.qty_per_unit
            total_pcs = order.batch_size * qty
            lines.append(f"    {op.pattern.name_en}  ×  {total_pcs} pcs")

    content = "\n".join(lines)
    return StreamingResponse(
        io.BytesIO(content.encode("utf-8")),
        media_type="text/plain; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="bom_{run_id}.txt"'},
    )


@router.get("/marker-pdf/{run_id}")
def export_marker_pdf(run_id: int, lang: str = "en", db: Session = Depends(get_db)):
    """Export marker map as a PDF using ReportLab."""
    run = db.query(MarkerRun).filter(MarkerRun.id == run_id).first()
    if not run:
        raise HTTPException(status_code=404, detail="Run not found")

    order = db.query(Order).filter(Order.id == run.order_id).first()
    fabric = db.query(Fabric).filter(Fabric.id == order.fabric_id).first()

    try:
        from reportlab.lib.pagesizes import A3, landscape
        from reportlab.pdfgen import canvas as rl_canvas
        from reportlab.lib import colors
        from reportlab.pdfbase import pdfmetrics
        from reportlab.pdfbase.ttfonts import TTFont
        import colorsys

        buf = io.BytesIO()
        page_w, page_h = landscape(A3)
        c = rl_canvas.Canvas(buf, pagesize=(page_w, page_h))

        # Scale: fit fabric width into page (with margins)
        margin = 40
        usable_page_w = page_w - 2 * margin
        usable_page_h = page_h - 2 * margin - 60  # reserve space for header

        fabric_w = fabric.usable_width_cm
        marker_len = run.total_length_cm
        scale = min(usable_page_w / fabric_w, usable_page_h / marker_len) if marker_len > 0 else 1.0

        origin_x = margin
        origin_y = margin + 40  # leave room at bottom for legend

        def to_pdf(cx, cy):
            return origin_x + cx * scale, origin_y + cy * scale

        # Draw fabric background
        c.setFillColorRGB(0.95, 0.95, 0.95)
        c.setStrokeColorRGB(0.5, 0.5, 0.5)
        pdf_x, pdf_y = to_pdf(0, 0)
        c.rect(pdf_x, pdf_y, fabric_w * scale, marker_len * scale, fill=1, stroke=1)

        # Draw each piece
        color_cache: dict = {}
        for placement in run.placements_json:
            hex_color = placement.get("color", "#4A90D9").lstrip("#")
            if hex_color not in color_cache:
                r = int(hex_color[0:2], 16) / 255
                g = int(hex_color[2:4], 16) / 255
                b = int(hex_color[4:6], 16) / 255
                color_cache[hex_color] = (r, g, b)
            r, g, b = color_cache[hex_color]

            poly = placement["polygon_json"]
            if len(poly) < 3:
                continue

            pts = [to_pdf(p[0], p[1]) for p in poly]
            path = c.beginPath()
            path.moveTo(*pts[0])
            for pt in pts[1:]:
                path.lineTo(*pt)
            path.close()

            c.setFillColorRGB(r, g, b, 0.4)
            c.setStrokeColorRGB(r * 0.7, g * 0.7, b * 0.7)
            c.setLineWidth(0.5)
            c.drawPath(path, fill=1, stroke=1)

            # Label
            cx = sum(p[0] for p in poly) / len(poly)
            cy = sum(p[1] for p in poly) / len(poly)
            lx, ly = to_pdf(cx, cy)
            name = placement["name_zh"] if lang == "zh" else placement["name_en"]
            c.setFillColorRGB(0, 0, 0)
            c.setFont("Helvetica", max(6, min(10, int(scale * 2))))
            c.drawCentredString(lx, ly, name[:12])

        # Header
        c.setFont("Helvetica-Bold", 14)
        c.setFillColorRGB(0, 0, 0)
        title = f"排料图 | Marker Map — {order.name}" if lang == "zh" else f"Marker Map — {order.name}"
        c.drawString(margin, page_h - 30, title)
        c.setFont("Helvetica", 10)
        eff_label = f"利用率: {run.efficiency_pct:.1f}%  |  总用料: {run.total_material_m:.2f}m" if lang == "zh" \
            else f"Efficiency: {run.efficiency_pct:.1f}%  |  Total: {run.total_material_m:.2f}m"
        c.drawString(margin, page_h - 50, eff_label)

        c.save()
        buf.seek(0)

        filename = f"marker_{run_id}.pdf"
        return StreamingResponse(
            buf,
            media_type="application/pdf",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'},
        )

    except ImportError:
        raise HTTPException(status_code=500, detail="ReportLab not installed")
