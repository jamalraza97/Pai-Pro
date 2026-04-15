import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Tabs, Typography, Button, Space, Spin, message,
  Popconfirm, Card, Table, Tag, Row, Col,
  Switch, InputNumber, Divider, Alert,
} from "antd";
import {
  ArrowLeftOutlined, PlayCircleOutlined, ThunderboltOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import type { Fabric, Order, NestResult } from "../types";
import { useStore } from "../store";
import type { OrderInput } from "../store";
import { cmToDisplay, mToDisplayLength, widthLabel, lengthLabel } from "../utils/units";
import { runNesting as computeNesting } from "../nesting/engine";
import FabricForm from "../components/FabricForm";
import PatternLibrary from "../components/PatternLibrary";
import OrderForm from "../components/OrderForm";
import MarkerCanvas from "../components/MarkerCanvas";
import EfficiencyCard from "../components/Reports/EfficiencyCard";
import BOMCard from "../components/Reports/BOMCard";
import QuickCalc from "../components/QuickCalc";

const { Title, Text } = Typography;

export default function ProjectDetail() {
  const { id } = useParams<{ id: string }>();
  const projectId = Number(id);
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();

  const {
    getProject, getFabrics, getPatterns, getOrders,
    setCurrentProject, addFabric, updateFabric, deleteFabric,
    addPattern, updatePattern, deletePattern,
    addOrder, updateOrder, deleteOrder,
    nestResult, setNestResult,
    unitSystem,
  } = useStore();

  const wLabel = widthLabel(unitSystem);
  const lLabel = lengthLabel(unitSystem);

  // Derive data from store
  const project  = getProject(projectId);
  const fabrics  = getFabrics(projectId);
  const patterns = getPatterns(projectId);
  const orders   = getOrders(projectId);

  const [nesting, setNesting] = useState(false);

  const [fabricModal, setFabricModal] = useState(false);
  const [editFabric,  setEditFabric]  = useState<Fabric | null>(null);
  const [orderModal,  setOrderModal]  = useState(false);
  const [editOrder,   setEditOrder]   = useState<Order | null>(null);

  const [selectedOrderId, setSelectedOrderId] = useState<number | null>(null);
  const [useAnnealing,    setUseAnnealing]     = useState(true);
  const [maxIter,         setMaxIter]          = useState(300);

  const [activeTab, setActiveTab] = useState("fabrics");

  useEffect(() => {
    if (!project) { navigate("/"); return; }
    setCurrentProject(project);
  }, [projectId]);

  // Refresh helper — store is reactive, this just triggers re-render via re-read
  const refresh = () => { /* store is reactive; no-op needed */ };

  // Run nesting in a web worker (or synchronously if small)
  const handleRunNesting = () => {
    if (!selectedOrderId) {
      message.warning(i18n.language === "zh" ? "请先选择订单" : "Select an order first");
      return;
    }
    const order = orders.find((o) => o.id === selectedOrderId);
    if (!order) return;
    const fabric = fabrics.find((f) => f.id === order.fabric_id);
    if (!fabric) { message.error("Fabric not found"); return; }

    setNesting(true);
    // Run asynchronously to not block the UI
    setTimeout(() => {
      try {
        const nestPatterns = order.order_patterns.map((op) => ({
          id:               op.pattern_id,
          polygon_json:     op.pattern.polygon_json as [number, number][],
          qty_per_unit:     op.qty_override ?? op.pattern.qty_per_unit,
          rotation_allowed: op.pattern.rotation_allowed,
          name_en:          op.pattern.name_en,
          name_zh:          op.pattern.name_zh,
          color:            op.pattern.color,
          area_cm2:         op.pattern.area_cm2,
        }));

        const output = computeNesting({
          patterns:       nestPatterns,
          fabric: {
            usable_width_cm: fabric.usable_width_cm,
            gap_mm:          fabric.gap_mm,
            shrinkage_pct:   fabric.shrinkage_pct,
            fabric_type:     fabric.fabric_type,
          },
          batch_size:     order.batch_size,
          use_annealing:  useAnnealing,
          max_iterations: maxIter,
        });

        const result: NestResult = {
          run_id:              Date.now(),
          order_id:            selectedOrderId,
          placements:          output.placements,
          total_length_cm:     output.total_length_cm,
          efficiency_pct:      output.efficiency_pct,
          total_material_m:    output.total_material_m,
          usable_width_cm:     fabric.usable_width_cm,
          filling_suggestions: output.filling_suggestions,
        };

        setNestResult(result);
        setActiveTab("marker");
        message.success(
          i18n.language === "zh"
            ? `排料完成，利用率 ${result.efficiency_pct.toFixed(1)}%`
            : `Nesting done — efficiency ${result.efficiency_pct.toFixed(1)}%`,
        );
      } catch (err) {
        message.error(err instanceof Error ? err.message : "Nesting failed");
      } finally {
        setNesting(false);
      }
    }, 20);
  };

  const getOrderById  = (oid: number) => orders.find((o) => o.id === oid);
  const getFabricById = (fid?: number) => fabrics.find((f) => f.id === fid);

  const activeFabric = nestResult
    ? getFabricById(getOrderById(nestResult.order_id)?.fabric_id)
    : undefined;

  if (!project) {
    return <div style={{ textAlign: "center", padding: 100 }}><Spin size="large" /></div>;
  }

  return (
    <div style={{ padding: "24px 32px", maxWidth: 1400, margin: "0 auto" }}>
      <Space style={{ marginBottom: 20 }}>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate("/")} type="text">
          {t("common.back")}
        </Button>
        <Title level={3} style={{ margin: 0 }}>{project.name}</Title>
      </Space>

      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          // ── FABRICS ────────────────────────────────────────────────────────
          {
            key:   "fabrics",
            label: t("project.fabric"),
            children: (
              <div>
                <div style={{ marginBottom: 12, textAlign: "right" }}>
                  <Button type="primary" onClick={() => { setEditFabric(null); setFabricModal(true); }}>
                    + {t("fabric.add")}
                  </Button>
                </div>

                <Row gutter={[16, 16]}>
                  {fabrics.map((f) => (
                    <Col xs={24} md={12} lg={8} key={f.id}>
                      <Card
                        style={{ background: "#141414", border: "1px solid #303030" }}
                        actions={[
                          <Button key="e" type="text" size="small" onClick={() => { setEditFabric(f); setFabricModal(true); }}>
                            {t("common.edit")}
                          </Button>,
                          <Popconfirm key="d" title={t("common.confirm")} onConfirm={() => { deleteFabric(f.id); refresh(); }}>
                            <Button type="text" danger size="small">{t("common.delete")}</Button>
                          </Popconfirm>,
                        ]}
                      >
                        <Card.Meta
                          title={f.name}
                          description={
                            <Space direction="vertical" size={4}>
                              <Text style={{ color: "#888", fontSize: 12 }}>
                                {cmToDisplay(f.usable_width_cm, unitSystem).toFixed(1)} {wLabel}{" "}
                                {i18n.language === "zh" ? "有效幅" : "usable"} /{" "}
                                {cmToDisplay(f.total_width_cm, unitSystem).toFixed(1)} {wLabel}{" "}
                                {i18n.language === "zh" ? "总幅" : "total"}
                              </Text>
                              <Space>
                                <Tag>{t(`fabric.type.${f.fabric_type}`)}</Tag>
                                {f.shrinkage_pct > 0 && <Tag color="orange">Shrinkage {f.shrinkage_pct}%</Tag>}
                                <Tag>Gap {f.gap_mm}mm</Tag>
                              </Space>
                            </Space>
                          }
                        />
                      </Card>
                    </Col>
                  ))}
                </Row>

                <FabricForm
                  open={fabricModal}
                  projectId={projectId}
                  initial={editFabric}
                  onSave={async (vals) => {
                    const data = vals as Omit<Fabric, "id" | "created_at">;
                    if (editFabric) updateFabric(editFabric.id, data);
                    else addFabric(data);
                    setFabricModal(false);
                  }}
                  onCancel={() => setFabricModal(false)}
                />
              </div>
            ),
          },

          // ── PATTERNS ──────────────────────────────────────────────────────
          {
            key:   "patterns",
            label: t("project.patterns"),
            children: (
              <PatternLibrary projectId={projectId} patterns={patterns} onRefresh={refresh} />
            ),
          },

          // ── ORDERS ────────────────────────────────────────────────────────
          {
            key:   "orders",
            label: t("project.orders"),
            children: (
              <div>
                <div style={{ marginBottom: 12, textAlign: "right" }}>
                  <Button
                    type="primary"
                    disabled={fabrics.length === 0 || patterns.length === 0}
                    onClick={() => { setEditOrder(null); setOrderModal(true); }}
                  >
                    + {t("order.add")}
                  </Button>
                </div>

                {(fabrics.length === 0 || patterns.length === 0) && (
                  <Alert
                    type="warning"
                    message={i18n.language === "zh"
                      ? "请先添加面料和纸样，再创建订单"
                      : "Add at least one fabric and one pattern before creating an order"}
                    style={{ marginBottom: 12 }}
                  />
                )}

                <Table
                  dataSource={orders}
                  rowKey="id"
                  size="small"
                  columns={[
                    { title: t("order.name"), dataIndex: "name", render: (v: string) => <Text strong>{v}</Text> },
                    { title: t("order.batchSize"), dataIndex: "batch_size" },
                    { title: t("order.fabric"), dataIndex: "fabric_id", render: (fid: number) => getFabricById(fid)?.name ?? "—" },
                    {
                      title: t("order.patterns"),
                      render: (_: unknown, rec: Order) => (
                        <Space wrap>
                          {rec.order_patterns.map((op) => {
                            const name = i18n.language === "zh" && op.pattern.name_zh ? op.pattern.name_zh : op.pattern.name_en;
                            return <Tag key={op.id} color={op.pattern.color}>{name}</Tag>;
                          })}
                        </Space>
                      ),
                    },
                    {
                      title: "",
                      render: (_: unknown, rec: Order) => (
                        <Space>
                          <Button size="small" onClick={() => { setEditOrder(rec); setOrderModal(true); }}>{t("common.edit")}</Button>
                          <Popconfirm title={t("common.confirm")} onConfirm={() => { deleteOrder(rec.id); refresh(); }}>
                            <Button size="small" danger>{t("common.delete")}</Button>
                          </Popconfirm>
                        </Space>
                      ),
                    },
                  ]}
                />

                <OrderForm
                  open={orderModal}
                  projectId={projectId}
                  fabrics={fabrics}
                  patterns={patterns}
                  initial={editOrder}
                  onSave={async (vals) => {
                    const input = vals as unknown as OrderInput;
                    if (editOrder) updateOrder(editOrder.id, input);
                    else addOrder(projectId, input);
                    setOrderModal(false);
                  }}
                  onCancel={() => setOrderModal(false)}
                />
              </div>
            ),
          },

          // ── NESTING ──────────────────────────────────────────────────────
          {
            key:   "nesting",
            label: t("nesting.title"),
            children: (
              <Card style={{ background: "#141414", border: "1px solid #303030" }}>
                <Row gutter={24} align="middle">
                  <Col span={8}>
                    <div style={{ marginBottom: 12 }}>
                      <Text style={{ color: "#888", display: "block", marginBottom: 6 }}>{t("order.title")}</Text>
                      <select
                        value={selectedOrderId ?? ""}
                        onChange={(e) => setSelectedOrderId(Number(e.target.value) || null)}
                        style={{
                          width: "100%", background: "#1f1f1f", color: "#fff",
                          border: "1px solid #434343", borderRadius: 6, padding: "6px 10px", fontSize: 14,
                        }}
                      >
                        <option value="">— {i18n.language === "zh" ? "选择订单" : "Select order"} —</option>
                        {orders.map((o) => (
                          <option key={o.id} value={o.id}>{o.name} ({o.batch_size} units)</option>
                        ))}
                      </select>
                    </div>
                  </Col>
                  <Col span={7}>
                    <Space direction="vertical" size={8}>
                      <Space>
                        <Text style={{ color: "#888" }}>{t("nesting.useAnnealing")}</Text>
                        <Switch checked={useAnnealing} onChange={setUseAnnealing} size="small" />
                      </Space>
                      {useAnnealing && (
                        <Space>
                          <Text style={{ color: "#888" }}>{t("nesting.maxIterations")}</Text>
                          <InputNumber
                            value={maxIter} onChange={(v) => setMaxIter(v ?? 300)}
                            min={50} max={1000} size="small" style={{ width: 80 }}
                          />
                        </Space>
                      )}
                    </Space>
                  </Col>
                  <Col span={9} style={{ textAlign: "right" }}>
                    <Button
                      type="primary" size="large"
                      icon={nesting ? undefined : <ThunderboltOutlined />}
                      loading={nesting} disabled={!selectedOrderId}
                      onClick={handleRunNesting}
                    >
                      {nesting ? t("nesting.running") : t("nesting.run")}
                    </Button>
                  </Col>
                </Row>
              </Card>
            ),
          },

          // ── MARKER CANVAS ────────────────────────────────────────────────
          {
            key:   "marker",
            label: t("canvas.title"),
            children: nestResult ? (
              <MarkerCanvas result={nestResult} fabric={activeFabric} canvasWidth={1100} canvasHeight={620} />
            ) : (
              <div style={{ textAlign: "center", padding: 80, color: "#555" }}>
                <PlayCircleOutlined style={{ fontSize: 40, marginBottom: 12, display: "block" }} />
                {i18n.language === "zh"
                  ? "先在「执行排料」中运行排料，结果将显示在此处"
                  : "Run nesting first — the marker map will appear here"}
              </div>
            ),
          },

          // ── QUICK CALC ───────────────────────────────────────────────────
          {
            key:   "quickcalc",
            label: i18n.language === "zh" ? "幅宽测算" : "Quick Calc",
            children: (
              <QuickCalc fabrics={fabrics} patterns={patterns} />
            ),
          },

          // ── REPORTS ──────────────────────────────────────────────────────
          {
            key:   "reports",
            label: t("report.title"),
            children: nestResult ? (
              (() => {
                const order  = getOrderById(nestResult.order_id);
                const fabric = getFabricById(order?.fabric_id);
                return order && fabric ? (
                  <div>
                    <EfficiencyCard result={nestResult} />
                    <BOMCard result={nestResult} order={order} fabric={fabric} />
                  </div>
                ) : null;
              })()
            ) : (
              <div style={{ textAlign: "center", padding: 80, color: "#555" }}>
                {i18n.language === "zh" ? "先运行排料，报告将显示在此处" : "Run nesting first — reports will appear here"}
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}

