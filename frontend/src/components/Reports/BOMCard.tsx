import { Card, Table, Button, Space, Divider, Typography, Tag, Progress } from "antd";
import { DownloadOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import type { NestResult, Order, Fabric } from "../../types";
import { useStore } from "../../store";
import {
  mToDisplayLength, cmToDisplay, cm2ToDisplay,
  widthLabel, lengthLabel, areaLabel,
} from "../../utils/units";

const { Text, Title } = Typography;

interface Props {
  result: NestResult;
  order:  Order;
  fabric: Fabric;
}

export default function BOMCard({ result, order, fabric }: Props) {
  const { t, i18n } = useTranslation();
  const { unitSystem } = useStore();
  const lang    = i18n.language;
  const wLabel  = widthLabel(unitSystem);
  const lLabel  = lengthLabel(unitSystem);
  const aLabel  = areaLabel(unitSystem);

  const netM        = result.total_length_cm / 100;
  const netDisplay  = mToDisplayLength(netM, unitSystem);
  const shrinkAddM  = netM * (fabric.shrinkage_pct / 100);
  const shrinkDisplay = mToDisplayLength(shrinkAddM, unitSystem);
  const totalDisplay  = mToDisplayLength(result.total_material_m, unitSystem);
  const widthDisplay  = cmToDisplay(fabric.usable_width_cm, unitSystem).toFixed(1);
  const wasteP        = (100 - result.efficiency_pct).toFixed(1);

  // Client-side BOM text download
  const handleDownloadBom = () => {
    const lines = [
      `=== Bill of Materials ===`,
      `Order: ${order.name}`,
      `Batch: ${order.batch_size} units`,
      `Fabric: ${fabric.name} (${widthDisplay} ${wLabel} wide)`,
      ``,
      `Net length:       ${netDisplay.toFixed(2)} ${lLabel}`,
      `+ Shrinkage (${fabric.shrinkage_pct}%): + ${shrinkDisplay.toFixed(2)} ${lLabel}`,
      `Total to purchase: ${totalDisplay.toFixed(3)} ${lLabel}`,
      ``,
      `Efficiency: ${result.efficiency_pct.toFixed(1)}%   Waste: ${wasteP}%`,
      ``,
      `--- Pattern Breakdown ---`,
      ...order.order_patterns.map((op) => {
        const qty = op.qty_override ?? op.pattern.qty_per_unit;
        return `  ${op.pattern.name_en}: ${qty}/unit × ${order.batch_size} = ${order.batch_size * qty} pcs`;
      }),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `BOM-${order.name.replace(/\s+/g, "_")}.txt`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const patternRows = order.order_patterns.map((op) => {
    const qty       = op.qty_override ?? op.pattern.qty_per_unit;
    const totalPcs  = order.batch_size * qty;
    const name      = lang === "zh" && op.pattern.name_zh ? op.pattern.name_zh : op.pattern.name_en;
    const areaDisp  = cm2ToDisplay(op.pattern.area_cm2, unitSystem);

    // Bounding box of the pattern polygon
    const pts = op.pattern.polygon_json as [number, number][];
    const xs  = pts.map((p) => p[0]);
    const pieceBbWidthCm  = Math.max(...xs) - Math.min(...xs);
    const pieceWidthDisp  = cmToDisplay(pieceBbWidthCm, unitSystem);
    const fitsPerRow      = pieceBbWidthCm > 0
      ? Math.floor(fabric.usable_width_cm / pieceBbWidthCm) : 0;
    const usedWidthCm     = fitsPerRow * pieceBbWidthCm;
    const wastedWidthCm   = fabric.usable_width_cm - usedWidthCm;
    const widthUsagePct   = fitsPerRow > 0
      ? (usedWidthCm / fabric.usable_width_cm) * 100 : 0;
    const wastePct        = 100 - widthUsagePct;

    return {
      key: op.id, name, qty, totalPcs, area: areaDisp,
      pieceWidthDisp, fitsPerRow,
      usedWidthDisp:   cmToDisplay(usedWidthCm, unitSystem),
      wastedWidthDisp: cmToDisplay(wastedWidthCm, unitSystem),
      widthUsagePct, wastePct,
    };
  });

  return (
    <Card
      title={t("report.bom")}
      extra={
        <Button icon={<DownloadOutlined />} size="small" onClick={handleDownloadBom}>
          {t("report.exportBom")}
        </Button>
      }
    >
      {/* Header block */}
      <div
        style={{
          background:   "#141414",
          border:       "1px solid #303030",
          borderRadius: 6,
          padding:      "12px 16px",
          marginBottom: 16,
          fontFamily:   "monospace",
          fontSize:     13,
        }}
      >
        <Title level={5} style={{ margin: "0 0 8px 0" }}>
          {lang === "zh" ? `订单：${order.name}` : `Order: ${order.name}`}
        </Title>
        <Text style={{ color: "#888" }}>
          {lang === "zh"
            ? `批量：${order.batch_size} 件 ｜ 面料：${fabric.name}（幅宽 ${widthDisplay} ${wLabel}）`
            : `Batch: ${order.batch_size} units | Fabric: ${fabric.name} (${widthDisplay} ${wLabel} wide)`}
        </Text>

        <Divider style={{ margin: "12px 0", borderColor: "#303030" }} />

        <Space direction="vertical" size={2}>
          <Space>
            <Text style={{ color: "#888", minWidth: 220 }}>
              {lang === "zh" ? "净用料长度：" : "Net length required:"}
            </Text>
            <Text strong>{netDisplay.toFixed(2)} {lLabel}</Text>
          </Space>
          <Space>
            <Text style={{ color: "#888", minWidth: 220 }}>
              {lang === "zh"
                ? `+ 缩水率 (${fabric.shrinkage_pct}%)：`
                : `+ Shrinkage (${fabric.shrinkage_pct}%):`}
            </Text>
            <Text strong>+ {shrinkDisplay.toFixed(2)} {lLabel}</Text>
          </Space>
          <Divider style={{ margin: "6px 0", borderColor: "#303030" }} />
          <Space>
            <Text style={{ color: "#1677ff", fontWeight: 700, minWidth: 220 }}>
              {lang === "zh" ? "采购总量：" : "Total to purchase:"}
            </Text>
            <Text strong style={{ color: "#1677ff", fontSize: 16 }}>
              {totalDisplay.toFixed(3)} {lLabel}
            </Text>
          </Space>
        </Space>

        <Divider style={{ margin: "12px 0", borderColor: "#303030" }} />

        <Space size={24}>
          <Space>
            <Text style={{ color: "#888" }}>{t("report.efficiency")}:</Text>
            <Tag color={result.efficiency_pct >= 85 ? "green" : result.efficiency_pct >= 75 ? "orange" : "red"}>
              {result.efficiency_pct.toFixed(1)}%
            </Tag>
          </Space>
          <Space>
            <Text style={{ color: "#888" }}>{t("report.waste")}:</Text>
            <Tag color="default">{wasteP}%</Tag>
          </Space>
          <Space>
            <Text style={{ color: "#888" }}>{t("units.label")}:</Text>
            <Tag>{unitSystem === "imperial" ? "Imperial (in/yd)" : "Metric (cm/m)"}</Tag>
          </Space>
        </Space>
      </div>

      {/* Pattern breakdown */}
      <Title level={5} style={{ marginBottom: 8 }}>{t("report.patternBreakdown")}</Title>
      <Table
        dataSource={patternRows}
        size="small"
        pagination={false}
        columns={[
          {
            title: lang === "zh" ? "纸样名称" : "Pattern",
            dataIndex: "name",
            render: (v: string, r: typeof patternRows[0]) => (
              <Space>
                <span style={{ display:"inline-block", width:10, height:10, borderRadius:2, background: order.order_patterns.find(op => {
                  const nm = lang === "zh" && op.pattern.name_zh ? op.pattern.name_zh : op.pattern.name_en;
                  return nm === v && op.id === r.key;
                })?.pattern.color ?? "#888" }} />
                <Text strong>{v}</Text>
              </Space>
            ),
          },
          { title: lang === "zh" ? "每件" : "Qty/unit", dataIndex: "qty" },
          {
            title:     lang === "zh" ? "总片数" : "Total pieces",
            dataIndex: "totalPcs",
            render:    (v: number) => <Tag color="blue">{v} {t("common.pcs")}</Tag>,
          },
          {
            title:     lang === "zh" ? `裁片宽 (${wLabel})` : `Piece Width (${wLabel})`,
            dataIndex: "pieceWidthDisp",
            render:    (v: number) => `${v.toFixed(1)} ${wLabel}`,
          },
          {
            title:     lang === "zh" ? "每行排数" : "Fits / Row",
            dataIndex: "fitsPerRow",
            render:    (v: number) => <Tag color={v >= 2 ? "blue" : "orange"}>{v > 0 ? `× ${v}` : "—"}</Tag>,
          },
          {
            title:     lang === "zh" ? `有效幅宽 (${wLabel})` : `Width Used (${wLabel})`,
            render:    (_: unknown, r: typeof patternRows[0]) => (
              <Space direction="vertical" size={2} style={{ minWidth: 100 }}>
                <Text>
                  {r.usedWidthDisp.toFixed(1)}{" "}
                  <Text style={{ color:"#888", fontSize:11 }}>
                    / {widthDisplay} {wLabel}
                  </Text>
                </Text>
                <Progress
                  percent={parseFloat(r.widthUsagePct.toFixed(1))}
                  size="small"
                  strokeColor={r.widthUsagePct >= 80 ? "#52c41a" : r.widthUsagePct >= 60 ? "#faad14" : "#ff4d4f"}
                  showInfo={false}
                />
              </Space>
            ),
          },
          {
            title:     lang === "zh" ? "幅宽利用 / 浪费" : "Usage / Waste",
            render:    (_: unknown, r: typeof patternRows[0]) => (
              <Space direction="vertical" size={1}>
                <Tag color={r.widthUsagePct >= 80 ? "green" : r.widthUsagePct >= 60 ? "orange" : "red"}>
                  {r.widthUsagePct.toFixed(1)}% used
                </Tag>
                <Tag color="default" style={{ fontSize:11 }}>
                  {r.wastedWidthDisp.toFixed(1)} {wLabel} waste ({r.wastePct.toFixed(1)}%)
                </Tag>
              </Space>
            ),
          },
        ]}
      />
    </Card>
  );
}
