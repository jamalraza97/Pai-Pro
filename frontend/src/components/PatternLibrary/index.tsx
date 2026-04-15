import { useState } from "react";
import {
  Card, Button, Space, Table, Tag, Popconfirm, Modal, Form,
  Input, InputNumber, Select, Switch, Divider, message, Row, Col,
  Typography, Segmented, Tooltip,
} from "antd";
import {
  PlusOutlined, EditOutlined, DeleteOutlined,
  ScissorOutlined, QuestionCircleOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import type { Pattern } from "../../types";
import { useStore } from "../../store";
import { cmToDisplay, displayToCm, widthLabel } from "../../utils/units";
import PatternPreview from "./PatternPreview";

const { Text } = Typography;

const ROTATION_OPTIONS = ["none", "half", "quarter", "any"] as const;
const PALETTE = ["#4A90D9", "#E74C3C", "#2ECC71", "#F39C12", "#9B59B6", "#1ABC9C", "#E67E22", "#34495E"];

type ShapeMode = "rect" | "poly";

function shoelaceArea(pts: [number, number][]): number {
  if (pts.length < 3) return 0;
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    a += pts[i][0] * pts[j][1] - pts[j][0] * pts[i][1];
  }
  return Math.abs(a) / 2;
}

/** Returns true when the polygon is an axis-aligned rectangle */
function detectRect(pts: [number, number][]): { isRect: boolean; w: number; h: number } {
  if (pts.length !== 4) return { isRect: false, w: 0, h: 0 };
  const xs = pts.map((p) => Math.round(p[0] * 1e6) / 1e6);
  const ys = pts.map((p) => Math.round(p[1] * 1e6) / 1e6);
  const ux = [...new Set(xs)];
  const uy = [...new Set(ys)];
  if (ux.length !== 2 || uy.length !== 2) return { isRect: false, w: 0, h: 0 };
  return {
    isRect: true,
    w: Math.abs(ux[1] - ux[0]),
    h: Math.abs(uy[1] - uy[0]),
  };
}

/** Build a 4-point rectangle polygon from width and height (cm, origin at 0,0) */
function rectPolygon(w: number, h: number): [number, number][] {
  return [[0, 0], [w, 0], [w, h], [0, h]];
}

interface Props {
  projectId: number;
  patterns:  Pattern[];
  onRefresh: () => void;
}

export default function PatternLibrary({ projectId, patterns, onRefresh }: Props) {
  const { t, i18n } = useTranslation();
  const { addPattern, updatePattern, deletePattern } = useStore();
  const { unitSystem } = useStore();
  const wLabel = widthLabel(unitSystem);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing,   setEditing]   = useState<Pattern | null>(null);
  const [form]      = Form.useForm();
  const [points,    setPoints]    = useState<[number, number][]>([]);
  const [shapeMode, setShapeMode] = useState<ShapeMode>("rect");
  // Rectangle dimensions in display unit
  const [rectW, setRectW] = useState<number | null>(null);
  const [rectH, setRectH] = useState<number | null>(null);
  const [watchColor, setWatchColor] = useState(PALETTE[0]);

  const openAdd = () => {
    setEditing(null);
    setPoints([]);
    setShapeMode("rect");
    setRectW(null);
    setRectH(null);
    setWatchColor(PALETTE[0]);
    form.resetFields();
    form.setFieldsValue({
      color: PALETTE[0], rotation_allowed: "half",
      qty_per_unit: 1, mirror_allowed: false, grain_angle_deg: 0,
    });
    setModalOpen(true);
  };

  const openEdit = (pat: Pattern) => {
    setEditing(pat);
    setWatchColor(pat.color);
    const pts = pat.polygon_json as [number, number][];
    const { isRect, w, h } = detectRect(pts);
    if (isRect) {
      setShapeMode("rect");
      setRectW(parseFloat(cmToDisplay(w, unitSystem).toFixed(4)));
      setRectH(parseFloat(cmToDisplay(h, unitSystem).toFixed(4)));
      setPoints([]);
    } else {
      setShapeMode("poly");
      setPoints(pts);
      setRectW(null);
      setRectH(null);
    }
    form.setFieldsValue({ ...pat });
    setModalOpen(true);
  };

  const handleDelete = (id: number) => {
    deletePattern(id);
    onRefresh();
    message.success(t("common.success"));
  };

  // Derive the active polygon (in cm) based on current mode
  const activePoly = (): [number, number][] => {
    if (shapeMode === "rect" && rectW && rectH) {
      return rectPolygon(displayToCm(rectW, unitSystem), displayToCm(rectH, unitSystem));
    }
    return points;
  };

  const handleSave = (values: Partial<Pattern>) => {
    const poly = activePoly();
    if (poly.length < 3) {
      message.error(
        shapeMode === "rect"
          ? (i18n.language === "zh" ? "请输入宽度和高度" : "Enter width and height")
          : "Pattern needs at least 3 points",
      );
      return;
    }
    const area_cm2 = shoelaceArea(poly);
    const data = {
      ...values,
      polygon_json: poly,
      project_id: projectId,
      area_cm2,
    } as Omit<Pattern, "id" | "created_at">;

    if (editing) updatePattern(editing.id, data);
    else addPattern(data);

    setModalOpen(false);
    onRefresh();
    message.success(t("common.success"));
  };

  const addPoint = () => setPoints((prev) => [...prev, [0, 0]]);
  const updatePoint = (idx: number, axis: 0 | 1, val: number) =>
    setPoints((prev) => { const n = [...prev]; n[idx] = [...n[idx]] as [number,number]; n[idx][axis] = val; return n; });
  const removePoint = (idx: number) => setPoints((prev) => prev.filter((_, i) => i !== idx));

  const previewPoly = activePoly();

  const columns = [
    {
      title: i18n.language === "zh" ? "纸样名称" : "Pattern Name",
      render: (_: unknown, rec: Pattern) => (
        <Space>
          <span style={{ display:"inline-block", width:12, height:12, borderRadius:2, background:rec.color }} />
          <Text strong>{i18n.language === "zh" && rec.name_zh ? rec.name_zh : rec.name_en}</Text>
        </Space>
      ),
    },
    {
      title: i18n.language === "zh" ? "尺寸" : "Dimensions",
      render: (_: unknown, rec: Pattern) => {
        const pts = rec.polygon_json as [number, number][];
        const { isRect, w, h } = detectRect(pts);
        if (isRect) {
          const dw = cmToDisplay(w, unitSystem).toFixed(1);
          const dh = cmToDisplay(h, unitSystem).toFixed(1);
          return <Tag color="blue">{dw} × {dh} {wLabel}</Tag>;
        }
        const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
        const bw = cmToDisplay(Math.max(...xs) - Math.min(...xs), unitSystem).toFixed(1);
        const bh = cmToDisplay(Math.max(...ys) - Math.min(...ys), unitSystem).toFixed(1);
        return <Tag>{bw} × {bh} {wLabel}</Tag>;
      },
    },
    {
      title: t("pattern.area"),
      dataIndex: "area_cm2",
      render: (v: number) => `${v.toFixed(1)} cm²`,
    },
    { title: t("pattern.qtyPerUnit"), dataIndex: "qty_per_unit" },
    {
      title: t("pattern.rotation"),
      dataIndex: "rotation_allowed",
      render: (v: string) => <Tag>{t(`pattern.rotation.${v}`)}</Tag>,
    },
    {
      title: "",
      render: (_: unknown, rec: Pattern) => (
        <Space>
          <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(rec)} />
          <Popconfirm title={t("common.confirm")} onConfirm={() => handleDelete(rec.id)}>
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <Card
      title={
        <Space>
          <div style={{
            width: 26, height: 26,
            background: "linear-gradient(135deg, #7c3aed, #1677ff)",
            borderRadius: 6,
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            <ScissorOutlined style={{ color: "#fff", fontSize: 13 }} />
          </div>
          {t("pattern.title")}
        </Space>
      }
      style={{
        background: "linear-gradient(135deg, #0f1623 0%, #141414 100%)",
        border: "1px solid #1e2d47",
        borderRadius: 12,
      }}
      extra={
        <Button
          type="primary" icon={<PlusOutlined />} onClick={openAdd}
          style={{ background: "linear-gradient(135deg, #7c3aed, #1677ff)", border: "none" }}
        >
          {t("pattern.add")}
        </Button>
      }
    >
      <Table
        dataSource={patterns}
        columns={columns}
        rowKey="id"
        size="small"
        expandable={{
          expandedRowRender: (rec) => (
            <div style={{ display:"flex", gap:24, alignItems:"flex-start" }}>
              <PatternPreview polygon={rec.polygon_json as [number,number][]} color={rec.color} size={120} />
              <div style={{ fontSize:12, color:"#888" }}>
                <div>Grain: {rec.grain_angle_deg}°</div>
                <div>Mirror: {rec.mirror_allowed ? "Yes" : "No"}</div>
                <div>Points: {rec.polygon_json.length}</div>
              </div>
            </div>
          ),
        }}
      />

      <Modal
        open={modalOpen}
        title={
          <Space>
            <div style={{
              width: 28, height: 28,
              background: "linear-gradient(135deg, #7c3aed, #1677ff)",
              borderRadius: 6,
              display: "flex", alignItems: "center", justifyContent: "center",
            }}>
              <ScissorOutlined style={{ color: "#fff", fontSize: 14 }} />
            </div>
            {editing ? t("pattern.edit") : t("pattern.add")}
          </Space>
        }
        onCancel={() => setModalOpen(false)}
        footer={null}
        width={700}
      >
        <Form form={form} layout="vertical" onFinish={handleSave} style={{ marginTop: 16 }}>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="name_en" label={t("pattern.nameEn")}
                rules={[{ required: true }]}
                tooltip={t("tooltip.patternNameEn")}
              >
                <Input placeholder="e.g. Front Panel" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="name_zh" label={t("pattern.nameZh")}
                tooltip={t("tooltip.patternNameZh")}
              >
                <Input placeholder="例如：前片" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={8}>
              <Form.Item
                name="grain_angle_deg" label={t("pattern.grainAngle")}
                tooltip={t("tooltip.grainAngle")}
              >
                <InputNumber min={0} max={360} style={{ width:"100%" }} addonAfter="°" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="rotation_allowed" label={t("pattern.rotation")}
                tooltip={t("tooltip.rotation")}
              >
                <Select>
                  {ROTATION_OPTIONS.map((r) => (
                    <Select.Option key={r} value={r}>{t(`pattern.rotation.${r}`)}</Select.Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="qty_per_unit" label={t("pattern.qtyPerUnit")}
                tooltip={t("tooltip.qtyPerUnit")}
              >
                <InputNumber min={1} style={{ width:"100%" }} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={8}>
              <Form.Item
                name="mirror_allowed" label={t("pattern.mirror")}
                valuePropName="checked"
                tooltip={t("tooltip.mirror")}
              >
                <Switch />
              </Form.Item>
            </Col>
            <Col span={16}>
              <Form.Item
                name="color" label={t("pattern.color")}
                tooltip={t("tooltip.color")}
              >
                <Space wrap>
                  {PALETTE.map((c) => (
                    <div
                      key={c}
                      onClick={() => { form.setFieldValue("color", c); setWatchColor(c); }}
                      style={{
                        width:24, height:24, borderRadius:4, background:c, cursor:"pointer",
                        border: watchColor === c ? "2px solid #fff" : "2px solid transparent",
                      }}
                    />
                  ))}
                </Space>
              </Form.Item>
            </Col>
          </Row>

          {/* ── Shape input mode toggle ─────────────────────────────────── */}
          <Divider orientation="left" style={{ fontSize:13 }}>
            {t("pattern.shapeMode")}
          </Divider>

          <Segmented
            value={shapeMode}
            onChange={(v) => setShapeMode(v as ShapeMode)}
            options={[
              { label: t("pattern.shapeMode.rect"), value: "rect" },
              { label: t("pattern.shapeMode.poly"), value: "poly" },
            ]}
            style={{ marginBottom: 16 }}
            block
          />

          {/* ── Rectangle mode ─────────────────────────────────────────── */}
          {shapeMode === "rect" && (
            <Row gutter={16}>
              <Col span={12}>
                <div style={{ marginBottom: 16 }}>
                  <Space size={4} style={{ marginBottom: 4 }}>
                    <Text style={{ color:"#888", fontSize:12 }}>
                      {t("pattern.width")} ({wLabel})
                    </Text>
                    <Tooltip title={t("tooltip.rectWidth")}>
                      <QuestionCircleOutlined style={{ color:"#1677ff", fontSize:11, cursor:"help" }} />
                    </Tooltip>
                  </Space>
                  <InputNumber
                    min={0.1}
                    step={0.1}
                    value={rectW ?? undefined}
                    onChange={(v) => setRectW(v ?? null)}
                    addonAfter={wLabel}
                    style={{ width:"100%" }}
                    placeholder="e.g. 30"
                  />
                </div>
              </Col>
              <Col span={12}>
                <div style={{ marginBottom: 16 }}>
                  <Space size={4} style={{ marginBottom: 4 }}>
                    <Text style={{ color:"#888", fontSize:12 }}>
                      {t("pattern.height")} ({wLabel})
                    </Text>
                    <Tooltip title={t("tooltip.rectHeight")}>
                      <QuestionCircleOutlined style={{ color:"#1677ff", fontSize:11, cursor:"help" }} />
                    </Tooltip>
                  </Space>
                  <InputNumber
                    min={0.1}
                    step={0.1}
                    value={rectH ?? undefined}
                    onChange={(v) => setRectH(v ?? null)}
                    addonAfter={wLabel}
                    style={{ width:"100%" }}
                    placeholder="e.g. 20"
                  />
                </div>
              </Col>
              {rectW && rectH && (
                <Col span={24}>
                  <Tag color="green" style={{ marginBottom: 12 }}>
                    {i18n.language === "zh" ? "面积：" : "Area: "}
                    {(displayToCm(rectW, unitSystem) * displayToCm(rectH, unitSystem)).toFixed(1)} cm²
                  </Tag>
                </Col>
              )}
            </Row>
          )}

          {/* ── Polygon mode ───────────────────────────────────────────── */}
          {shapeMode === "poly" && (
            <>
              <Space style={{ marginBottom:12 }}>
                <Button onClick={addPoint}>{t("pattern.addPoint")}</Button>
                <Button danger onClick={() => setPoints([])}>{t("pattern.clearPoints")}</Button>
                {points.length > 0 && (
                  <Tag color="blue">
                    {points.length} pts — area: {shoelaceArea(points).toFixed(1)} cm²
                  </Tag>
                )}
              </Space>

              {points.length > 0 && (
                <div style={{ maxHeight:200, overflowY:"auto", marginBottom:12 }}>
                  {points.map((pt, idx) => (
                    <Space key={idx} style={{ marginBottom:4 }}>
                      <Text style={{ color:"#888", minWidth:24 }}>{idx + 1}.</Text>
                      <InputNumber
                        value={pt[0]} size="small" addonBefore="X" step={0.1}
                        onChange={(v) => updatePoint(idx, 0, v ?? 0)}
                        style={{ width:120 }}
                      />
                      <InputNumber
                        value={pt[1]} size="small" addonBefore="Y" step={0.1}
                        onChange={(v) => updatePoint(idx, 1, v ?? 0)}
                        style={{ width:120 }}
                      />
                      <Button size="small" danger onClick={() => removePoint(idx)}>×</Button>
                    </Space>
                  ))}
                </div>
              )}
            </>
          )}

          {/* ── Preview ────────────────────────────────────────────────── */}
          {previewPoly.length >= 3 && (
            <PatternPreview polygon={previewPoly} color={watchColor} size={160} />
          )}

          <Form.Item style={{ marginBottom:0, textAlign:"right", marginTop:16 }}>
            <Space>
              <Button onClick={() => setModalOpen(false)}>{t("common.cancel")}</Button>
              <Button
                type="primary" htmlType="submit"
                style={{ background:"linear-gradient(135deg, #7c3aed, #1677ff)", border:"none" }}
              >
                {t("common.save")}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
