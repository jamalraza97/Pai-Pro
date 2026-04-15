import { useState } from "react";
import {
  Card, Select, Table, Tag, InputNumber, Typography,
  Space, Alert, Row, Col, Progress, Divider,
} from "antd";
import { ColumnWidthOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import type { Fabric, Pattern } from "../../types";
import { useStore } from "../../store";
import {
  cmToDisplay, mToDisplayLength,
  widthLabel, lengthLabel,
} from "../../utils/units";

const { Text, Title } = Typography;

interface Props {
  fabrics:  Fabric[];
  patterns: Pattern[];
}

export default function QuickCalc({ fabrics, patterns }: Props) {
  const { t, i18n } = useTranslation();
  const { unitSystem } = useStore();
  const lang   = i18n.language;
  const wLabel = widthLabel(unitSystem);
  const lLabel = lengthLabel(unitSystem);

  const [fabricId,   setFabricId]   = useState<number | null>(null);
  const [quantities, setQuantities] = useState<Record<number, number>>({});

  const fabric = fabrics.find((f) => f.id === fabricId);

  // ── Per-pattern analysis ──────────────────────────────────────────────────
  const rows = patterns.map((pat) => {
    const pts = pat.polygon_json as [number, number][];
    const xs  = pts.map((p) => p[0]);
    const ys  = pts.map((p) => p[1]);
    const bbWidthCm  = Math.max(...xs) - Math.min(...xs);
    const bbHeightCm = Math.max(...ys) - Math.min(...ys);

    const fitsPerRow    = fabric && bbWidthCm > 0
      ? Math.floor(fabric.usable_width_cm / bbWidthCm) : 0;
    const usedWidthCm   = fitsPerRow * bbWidthCm;
    const wastedWidthCm = fabric ? fabric.usable_width_cm - usedWidthCm : 0;
    const widthUsagePct = fabric && fabric.usable_width_cm > 0
      ? (usedWidthCm / fabric.usable_width_cm) * 100 : 0;
    const wastePct      = 100 - widthUsagePct;

    const qty        = quantities[pat.id] ?? 0;
    const rowsNeeded = fitsPerRow > 0 && qty > 0 ? Math.ceil(qty / fitsPerRow) : 0;
    const lenNeededM = (rowsNeeded * bbHeightCm) / 100;

    const name = lang === "zh" && pat.name_zh ? pat.name_zh : pat.name_en;

    return {
      key:         pat.id,
      id:          pat.id,
      color:       pat.color,
      name,
      bbWidthCm,
      bbHeightCm,
      fitsPerRow,
      usedWidthCm,
      wastedWidthCm,
      widthUsagePct,
      wastePct,
      qty,
      rowsNeeded,
      lenNeededM,
    };
  });

  const hasQty = Object.values(quantities).some((q) => q > 0);

  // Colour helper for width usage
  const usageColor = (pct: number) =>
    pct >= 80 ? "green" : pct >= 60 ? "orange" : "red";

  const columns = [
    {
      title: lang === "zh" ? "纸样" : "Pattern",
      render: (_: unknown, r: typeof rows[0]) => (
        <Space>
          <span style={{ display:"inline-block", width:10, height:10, borderRadius:2, background:r.color }} />
          <Text strong>{r.name}</Text>
        </Space>
      ),
    },
    {
      title: lang === "zh" ? `裁片宽 (${wLabel})` : `Piece Width (${wLabel})`,
      render: (_: unknown, r: typeof rows[0]) =>
        `${cmToDisplay(r.bbWidthCm, unitSystem).toFixed(1)} ${wLabel}`,
    },
    {
      title: lang === "zh" ? `裁片高 (${wLabel})` : `Piece Height (${wLabel})`,
      render: (_: unknown, r: typeof rows[0]) =>
        `${cmToDisplay(r.bbHeightCm, unitSystem).toFixed(1)} ${wLabel}`,
    },
    {
      title: lang === "zh" ? "每行排数" : "Fits / Row",
      render: (_: unknown, r: typeof rows[0]) =>
        fabric ? (
          <Tag color={r.fitsPerRow >= 2 ? "blue" : "orange"}>
            {r.fitsPerRow === 0
              ? (lang === "zh" ? "超宽" : "Too wide")
              : `× ${r.fitsPerRow}`}
          </Tag>
        ) : "—",
    },
    {
      title: lang === "zh" ? `有效幅宽 (${wLabel})` : `Width Used (${wLabel})`,
      render: (_: unknown, r: typeof rows[0]) =>
        fabric ? (
          <Space direction="vertical" size={2} style={{ minWidth: 110 }}>
            <Text>
              {cmToDisplay(r.usedWidthCm, unitSystem).toFixed(1)} {wLabel}
              <Text style={{ color:"#888", fontSize:11, marginLeft:4 }}>
                / {cmToDisplay(fabric.usable_width_cm, unitSystem).toFixed(1)} {wLabel}
              </Text>
            </Text>
            <Progress
              percent={parseFloat(r.widthUsagePct.toFixed(1))}
              size="small"
              strokeColor={r.widthUsagePct >= 80 ? "#52c41a" : r.widthUsagePct >= 60 ? "#faad14" : "#ff4d4f"}
              showInfo={false}
            />
          </Space>
        ) : "—",
    },
    {
      title: lang === "zh" ? "幅宽利用率" : "Width Usage",
      render: (_: unknown, r: typeof rows[0]) =>
        fabric ? (
          <Space direction="vertical" size={1}>
            <Tag color={usageColor(r.widthUsagePct)}>
              {r.widthUsagePct.toFixed(1)}% used
            </Tag>
            <Tag color="default" style={{ fontSize:11 }}>
              {r.wastePct.toFixed(1)}% waste
            </Tag>
          </Space>
        ) : "—",
    },
    {
      title: lang === "zh" ? `浪费幅宽 (${wLabel})` : `Width Wasted (${wLabel})`,
      render: (_: unknown, r: typeof rows[0]) =>
        fabric ? (
          <Text style={{ color: r.wastePct > 30 ? "#ff4d4f" : "#888" }}>
            {cmToDisplay(r.wastedWidthCm, unitSystem).toFixed(1)} {wLabel}
          </Text>
        ) : "—",
    },
    {
      title: lang === "zh" ? "数量（件）" : "Qty (units)",
      render: (_: unknown, r: typeof rows[0]) => (
        <InputNumber
          size="small"
          min={0}
          value={quantities[r.id] || undefined}
          placeholder="0"
          onChange={(v) =>
            setQuantities((prev) => ({ ...prev, [r.id]: v ?? 0 }))
          }
          style={{ width: 80 }}
        />
      ),
    },
    ...(hasQty
      ? [
          {
            title: lang === "zh" ? "所需行数" : "Rows Needed",
            render: (_: unknown, r: typeof rows[0]) =>
              r.qty > 0 ? (
                <Tag color="purple">{r.rowsNeeded}</Tag>
              ) : "—",
          },
          {
            title: lang === "zh" ? `预估用料 (${lLabel})` : `Est. Length (${lLabel})`,
            render: (_: unknown, r: typeof rows[0]) =>
              r.qty > 0 ? (
                <Text strong style={{ color:"#1677ff" }}>
                  {mToDisplayLength(r.lenNeededM, unitSystem).toFixed(2)} {lLabel}
                </Text>
              ) : "—",
          },
        ]
      : []),
  ];

  return (
    <Card
      title={
        <Space>
          <ColumnWidthOutlined />
          {lang === "zh" ? "幅宽快速测算" : "Quick Width Calculator"}
        </Space>
      }
    >
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
        message={
          lang === "zh"
            ? "无需创建订单 — 选择面料即可查看每款纸样的幅宽利用率。输入数量可估算用料长度。"
            : "No order needed — select a fabric to see width utilization per pattern. Enter quantities for a length estimate."
        }
      />

      {/* Fabric selector */}
      <Row gutter={16} style={{ marginBottom: 20 }}>
        <Col xs={24} md={10}>
          <Space direction="vertical" style={{ width:"100%" }}>
            <Text style={{ color:"#888" }}>
              {lang === "zh" ? "选择面料" : "Select Fabric"}
            </Text>
            <Select
              style={{ width:"100%" }}
              placeholder={lang === "zh" ? "— 选择面料 —" : "— Select a fabric —"}
              value={fabricId ?? undefined}
              onChange={(v) => setFabricId(v)}
              options={fabrics.map((f) => ({ value: f.id, label: f.name }))}
              allowClear
              onClear={() => setFabricId(null)}
            />
          </Space>
        </Col>

        {fabric && (
          <Col xs={24} md={14}>
            <div
              style={{
                background:"#141414", border:"1px solid #303030",
                borderRadius:6, padding:"10px 14px",
                display:"flex", gap:24, flexWrap:"wrap",
              }}
            >
              <Space direction="vertical" size={0}>
                <Text style={{ color:"#888", fontSize:11 }}>
                  {lang === "zh" ? "总幅宽" : "Total width"}
                </Text>
                <Text strong>
                  {cmToDisplay(fabric.total_width_cm, unitSystem).toFixed(1)} {wLabel}
                </Text>
              </Space>
              <Space direction="vertical" size={0}>
                <Text style={{ color:"#888", fontSize:11 }}>
                  {lang === "zh" ? "有效幅宽" : "Usable width"}
                </Text>
                <Text strong style={{ color:"#52c41a" }}>
                  {cmToDisplay(fabric.usable_width_cm, unitSystem).toFixed(1)} {wLabel}
                </Text>
              </Space>
              <Space direction="vertical" size={0}>
                <Text style={{ color:"#888", fontSize:11 }}>
                  {lang === "zh" ? "单侧布边" : "Selvedge/side"}
                </Text>
                <Text>
                  {cmToDisplay(
                    (fabric.total_width_cm - fabric.usable_width_cm) / 2,
                    unitSystem,
                  ).toFixed(1)} {wLabel}
                </Text>
              </Space>
              <Space direction="vertical" size={0}>
                <Text style={{ color:"#888", fontSize:11 }}>
                  {lang === "zh" ? "面料类型" : "Fabric type"}
                </Text>
                <Tag style={{ marginTop:2 }}>{fabric.fabric_type}</Tag>
              </Space>
            </div>
          </Col>
        )}
      </Row>

      {patterns.length === 0 ? (
        <div style={{ textAlign:"center", padding:40, color:"#555" }}>
          {lang === "zh" ? "请先在「纸样库」中添加纸样" : "Add patterns in the Pattern Library first"}
        </div>
      ) : (
        <>
          <Divider orientation="left" style={{ fontSize:13, color:"#888" }}>
            {lang === "zh"
              ? `${patterns.length} 款纸样幅宽分析${fabric ? "" : "（请先选择面料）"}`
              : `${patterns.length} pattern${patterns.length !== 1 ? "s" : ""}${fabric ? " — width analysis" : " — select a fabric above"}`}
          </Divider>

          <Table
            dataSource={rows}
            columns={columns}
            size="small"
            pagination={false}
            scroll={{ x: true }}
          />

          {hasQty && fabric && (
            <>
              <Divider style={{ margin:"16px 0", borderColor:"#303030" }} />
              <Alert
                type="warning"
                showIcon
                message={
                  lang === "zh"
                    ? "提示：以上用料估算为各纸样独立排版，实际排料时各纸样会混排，总用料通常更少。建议使用「执行排料」获取精确结果。"
                    : "Note: length estimates assume each pattern fills its own rows. In a real marker, patterns interleave — actual consumption is typically lower. Run Nesting for precise results."
                }
              />
            </>
          )}
        </>
      )}
    </Card>
  );
}
