from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload
from typing import List

from app.database import get_db
from app.models import Order, OrderPattern, Fabric, MarkerRun
from app.schemas import NestRequest, NestResult, PlacementOut, MarkerRunOut
from app.nesting import run_nesting

router = APIRouter(prefix="/nest", tags=["nesting"])


@router.post("/", response_model=NestResult)
def nest_order(body: NestRequest, db: Session = Depends(get_db)):
    # Load order with patterns
    order = (
        db.query(Order)
        .options(joinedload(Order.order_patterns).joinedload(OrderPattern.pattern))
        .filter(Order.id == body.order_id)
        .first()
    )
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    if not order.fabric_id:
        raise HTTPException(status_code=422, detail="Order has no fabric assigned")

    fabric = db.query(Fabric).filter(Fabric.id == order.fabric_id).first()
    if not fabric:
        raise HTTPException(status_code=404, detail="Fabric not found")

    # Build pattern list with effective qty
    patterns = []
    for op in order.order_patterns:
        pat = op.pattern
        effective_qty = op.qty_override if op.qty_override else pat.qty_per_unit
        patterns.append({
            "id": pat.id,
            "polygon_json": pat.polygon_json,
            "area_cm2": pat.area_cm2,
            "rotation_allowed": pat.rotation_allowed,
            "qty_per_unit": effective_qty,
            "name_en": pat.name_en,
            "name_zh": pat.name_zh,
            "color": pat.color,
        })

    fabric_dict = {
        "usable_width_cm": fabric.usable_width_cm,
        "fabric_type": fabric.fabric_type,
        "gap_mm": fabric.gap_mm,
        "shrinkage_pct": fabric.shrinkage_pct,
    }

    result = run_nesting(
        patterns=patterns,
        fabric=fabric_dict,
        batch_size=order.batch_size,
        use_annealing=body.use_annealing,
        max_iterations=body.max_iterations,
    )

    # Persist the run
    run = MarkerRun(
        order_id=order.id,
        placements_json=result["placements"],
        total_length_cm=result["total_length_cm"],
        efficiency_pct=result["efficiency_pct"],
        total_material_m=result["total_material_m"],
        algorithm_params={"use_annealing": body.use_annealing, "max_iterations": body.max_iterations},
    )
    db.add(run)
    db.commit()
    db.refresh(run)

    placements = [PlacementOut(**p) for p in result["placements"]]

    return NestResult(
        run_id=run.id,
        order_id=order.id,
        placements=placements,
        total_length_cm=result["total_length_cm"],
        efficiency_pct=result["efficiency_pct"],
        total_material_m=result["total_material_m"],
        usable_width_cm=fabric.usable_width_cm,
        filling_suggestions=result.get("filling_suggestions", []),
    )


@router.get("/runs/{order_id}", response_model=List[MarkerRunOut])
def list_runs(order_id: int, db: Session = Depends(get_db)):
    return (
        db.query(MarkerRun)
        .filter(MarkerRun.order_id == order_id)
        .order_by(MarkerRun.created_at.desc())
        .all()
    )


@router.get("/runs/detail/{run_id}", response_model=MarkerRunOut)
def get_run(run_id: int, db: Session = Depends(get_db)):
    run = db.query(MarkerRun).filter(MarkerRun.id == run_id).first()
    if not run:
        raise HTTPException(status_code=404, detail="Run not found")
    return run
