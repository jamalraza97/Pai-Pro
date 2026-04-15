import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Tabs, Typography, Button, Space, Spin, message,
  Popconfirm, Card, Table, Tag, Row, Col,
  Switch, InputNumber, Divider, Alert,
} from "antd";
import {
  ArrowLeftOutlined, PlayCircleOutlined, HistoryOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import dayjs from "dayjs";
import type { Fabric, Pattern, Order, NestResult, MarkerRun } from "../types";
import {
  getProject, getFabrics, getPatterns, getOrders,
  createFabric, updateFabric, deleteFabric,
  createOrder, updateOrder, deleteOrder,
  runNesting, getNestRuns,
} from "../api";
import { useStore } from "../store";
import { cmToDisplay, mToDisplayLength, widthLabel, lengthLabel } from "../utils/units";
import FabricForm from "../components/FabricForm";
import PatternLibrary from "../components/PatternLibrary";
import OrderForm from "../components/OrderForm";
import MarkerCanvas from "../components/MarkerCanvas";
import EfficiencyCard from "../components/Reports/EfficiencyCard";
import BOMCard from "../components/Reports/BOMCard";

const { Title, Text } = Typography;

export default function ProjectDetail() {
  const { id } = useParams<{ id: string }>();
  const projectId = Number(id);
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { setCurrentProject, nestResult, setNestResult, unitSystem } = useStore();

  const wLabel = widthLabel(unitSystem);
  const lLabel = lengthLabel(unitSystem);

  const [fabrics,  setFabrics]  = useState<Fabric[]>([]);
  const [patterns, setPatterns] = useState<Pattern[]>([]);
  const [orders,   setOrders]   = useState<Order[]>([]);
  const [runs,     setRuns]     = useState<MarkerRun[]>([]);
  const [loading,  setLoading]  = useState(true);
  const [nesting,  setNesting]  = useState(false);

  const [fabricModal, setFabricModal] = useState(false);
  const [editFabric,  setEditFabric]  = useState<Fabric | null>(null);
  const [orderModal,  setOrderModal]  = useState(false);
  const [editOrder,   setEditOrder]   = useState<Order | null>(null);

  const [selectedOrderId, setSelectedOrderId] = useState<number | null>(null);
  const [useAnnealing,    setUseAnnealing]     = useState(true);
  const [maxIter,         setMaxIter]          = useState(500);

  const [activeTab, setActiveTab] = useState("fabrics");

  const loadAll = async () => {
    try {
      setLoading(true);
      const [proj, fab, pat, ord] = await Promise.all([
        getProject(projectId),
        getFabrics(projectId),
        getPatterns(projectId),
        getOrders(projectId),
      ]);
      setCurrentProject(proj);
      setFabrics(fab);
      setPatterns(pat);
      setOrders(ord);
    } catch {
      message.error("Failed to load project");
      navigate("/");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadAll(); }, [projectId]);

  const handleRunNesting = async () => {
    if (!selectedOrderId) {
      message.warning(i18n.language === "zh" ? "请先选择订单" : "Select an order first");
      return;
    }
    try {
      setNesting(true);
      const result = await runNesting(selectedOrderId, useAnnealing, maxIter);
      setNestResult(result);
      setActiveTab("marker");
      const freshRuns = await getNestRuns(selectedOrderId);
      setRuns(freshRuns);
      message.success(
        i18n.language === "zh"
          ? `排料完成，利用率 ${result.efficiency_pct.toFixed(1)}%`
          : `Nesting done — efficiency ${result.efficiency_pct.toFixed(1)}%`,
      );
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : "Nesting failed");
    } finally {
      setNesting(false);
    }
  };

  const loadRuns = async (orderId: number) => {
    const r = await getNestRuns(orderId);
    setRuns(r);
  };

  const getOrderById  = (id: number) => orders.find((o) => o.id === id);
  const getFabricById = (id?: number) => fabrics.find((f) => f.id === id);

  // Fabric for the active nest result
  const activeOrder  = nestResult ? getOrderById(nestResult.order_id) : null;
  const activeFabric = activeOrder ? getFabricById(activeOrder.fabric_id) : undefined;

  if (loading) {
    return <div style={{ textAlign: "center", padding: 100 }}><Spin size="large" /></div>;
  }

  return (
    <div style={{ padding: "24px 32px", maxWidth: 1400, margin: "0 auto" }}>
      <Space style={{ marginBottom: 20 }}>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate("/")} type="text">
          {t("common.back")}
        </Button>
        <Title level={3} style={{ margin: 0 }}>
          {useStore.getState().currentProject?.name ?? `Project ${projectId}`}
        </Title>
      </Space>

      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          // ── FABRICS ──────────────────────────────────────────────────────
          {
            key:   "fabrics",
            label: t("project.fabric"),
            children: (
              <div>
                <div style={{ marginBottom: 12, textAlign: "right" }}>
                  <Button
                    type="primary"
                    onClick={() => { setEditFabric(null); setFabricModal(true); }}
                  >
                    + {t("fabric.add")}
                  </Button>
                </div>

                <Row gutter={[16, 16]}>
                  {fabrics.map((f) => (
                    <Col xs={24} md={12} lg={8} key={f.id}>
                      <Card
                        style={{ background: "#141414", border: "1px solid #303030" }}
                        actions={[
                          <Button
                            key="e"
                            type="text"
                            size="small"
                            onClick={() => { setEditFabric(f); setFabricModal(true); }}
                          >
                            {t("common.edit")}
                          </Button>,
                          <Popconfirm
                            key="d"
                            title={t("common.confirm")}
                            onConfirm={() => deleteFabric(f.id).then(loadAll)}
                          >
                            <Button type="text" danger size="small">{t("common.delete")}</Button>
                          </Popconfirm>,
                        ]}
                      >
                        <Card.Meta
                          title={f.name}
                          description={
                            <Space direction="vertical" size={4}>
                              <Space>
                                <Text style={{ color: "#888", fontSize: 12 }}>
                                  {cmToDisplay(f.usable_width_cm, unitSystem).toFixed(1)} {wLabel}{" "}
                                  {i18n.language === "zh" ? "有效幅" : "usable"} /{" "}
                                  {cmToDisplay(f.total_width_cm, unitSystem).toFixed(1)} {wLabel}{" "}
                                  {i18n.language === "zh" ? "总幅" : "total"}
                                </Text>
                              </Space>
                              <Space>
                                <Tag>{t(`fabric.type.${f.fabric_type}`)}</Tag>
                                {f.shrinkage_pct > 0 && (
                                  <Tag color="orange">
                                    {i18n.language === "zh" ? "缩水" : "Shrinkage"} {f.shrinkage_pct}%
                                  </Tag>
                                )}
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
                    if (editFabric) await updateFabric(editFabric.id, vals);
                    else await createFabric(vals as Parameters<typeof createFabric>[0]);
                    setFabricModal(false);
                    loadAll();
                  }}
                  onCancel={() => setFabricModal(false)}
                />
              </div>
            ),
          },

          // ── PATTERNS ─────────────────────────────────────────────────────
          {
            key:   "patterns",
            label: t("project.patterns"),
            children: (
              <PatternLibrary
                projectId={projectId}
                patterns={patterns}
                onRefresh={loadAll}
              />
            ),
          },

          // ── ORDERS ───────────────────────────────────────────────────────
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
                    message={
                      i18n.language === "zh"
                        ? "请先添加面料和纸样，再创建订单"
                        : "Add at least one fabric and one pattern before creating an order"
                    }
                    style={{ marginBottom: 12 }}
                  />
                )}

                <Table
                  dataSource={orders}
                  rowKey="id"
                  size="small"
                  columns={[
                    {
                      title:     t("order.name"),
                      dataIndex: "name",
                      render:    (v: string) => <Text strong>{v}</Text>,
                    },
                    { title: t("order.batchSize"), dataIndex: "batch_size" },
                    {
                      title:     t("order.fabric"),
                      dataIndex: "fabric_id",
                      render:    (fid: number) => getFabricById(fid)?.name ?? "—",
                    },
                    {
                      title:  t("order.patterns"),
                      render: (_: unknown, rec: Order) => (
                        <Space wrap>
                          {rec.order_patterns.map((op) => {
                            const name =
                              i18n.language === "zh" && op.pattern.name_zh
                                ? op.pattern.name_zh
                                : op.pattern.name_en;
                            return (
                              <Tag key={op.id} color={op.pattern.color}>{name}</Tag>
                            );
                          })}
                        </Space>
                      ),
                    },
                    {
                      title:  "",
                      render: (_: unknown, rec: Order) => (
                        <Space>
                          <Button
                            size="small"
                            onClick={() => { setEditOrder(rec); setOrderModal(true); }}
                          >
                            {t("common.edit")}
                          </Button>
                          <Popconfirm
                            title={t("common.confirm")}
                            onConfirm={() => deleteOrder(rec.id).then(loadAll)}
                          >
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
                    if (editOrder) await updateOrder(editOrder.id, vals);
                    else await createOrder(vals);
                    setOrderModal(false);
                    loadAll();
                  }}
                  onCancel={() => setOrderModal(false)}
                />
              </div>
            ),
          },

          // ── NESTING ───────────────────────────────────────────────────────
          {
            key:   "nesting",
            label: t("nesting.title"),
            children: (
              <Card style={{ background: "#141414", border: "1px solid #303030" }}>
                <Row gutter={24} align="middle">
                  <Col span={8}>
                    <div style={{ marginBottom: 12 }}>
                      <Text style={{ color: "#888", display: "block", marginBottom: 6 }}>
                        {t("order.title")}
                      </Text>
                      <select
                        value={selectedOrderId ?? ""}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setSelectedOrderId(v || null);
                          if (v) loadRuns(v);
                        }}
                        style={{
                          width:      "100%",
                          background: "#1f1f1f",
                          color:      "#fff",
                          border:     "1px solid #434343",
                          borderRadius: 6,
                          padding:    "6px 10px",
                          fontSize:   14,
                        }}
                      >
                        <option value="">
                          — {i18n.language === "zh" ? "选择订单" : "Select order"} —
                        </option>
                        {orders.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.name} ({o.batch_size} units)
                          </option>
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
                            value={maxIter}
                            onChange={(v) => setMaxIter(v ?? 500)}
                            min={50}
                            max={2000}
                            size="small"
                            style={{ width: 80 }}
                          />
                        </Space>
                      )}
                    </Space>
                  </Col>
                  <Col span={9} style={{ textAlign: "right" }}>
                    <Button
                      type="primary"
                      size="large"
                      icon={nesting ? undefined : <ThunderboltOutlined />}
                      loading={nesting}
                      disabled={!selectedOrderId}
                      onClick={handleRunNesting}
                    >
                      {nesting ? t("nesting.running") : t("nesting.run")}
                    </Button>
                  </Col>
                </Row>

                {/* Run history */}
                {runs.length > 0 && (
                  <>
                    <Divider style={{ borderColor: "#303030" }} />
                    <Text style={{ color: "#888", display: "block", marginBottom: 8 }}>
                      <HistoryOutlined /> {t("nesting.history")}
                    </Text>
                    <Table
                      dataSource={runs}
                      rowKey="id"
                      size="small"
                      pagination={false}
                      columns={[
                        { title: "Run ID", dataIndex: "id", width: 80 },
                        {
                          title:     t("nesting.efficiency"),
                          dataIndex: "efficiency_pct",
                          render:    (v: number) => (
                            <Tag color={v >= 85 ? "green" : v >= 75 ? "orange" : "red"}>
                              {v.toFixed(1)}%
                            </Tag>
                          ),
                        },
                        {
                          title:     t("nesting.markerLength"),
                          dataIndex: "total_length_cm",
                          render:    (v: number) => (
                            `${mToDisplayLength(v / 100, unitSystem).toFixed(2)} ${lLabel}`
                          ),
                        },
                        {
                          title:     t("nesting.totalMaterial"),
                          dataIndex: "total_material_m",
                          render:    (v: number) => (
                            <Text strong>
                              {mToDisplayLength(v, unitSystem).toFixed(3)} {lLabel}
                            </Text>
                          ),
                        },
                        {
                          title:     "Date",
                          dataIndex: "created_at",
                          render:    (v: string) => dayjs(v).format("MM-DD HH:mm"),
                        },
                      ]}
                    />
                  </>
                )}
              </Card>
            ),
          },

          // ── MARKER CANVAS ────────────────────────────────────────────────
          {
            key:   "marker",
            label: t("canvas.title"),
            children: nestResult ? (
              <div>
                <MarkerCanvas
                  result={nestResult}
                  fabric={activeFabric}
                  canvasWidth={1100}
                  canvasHeight={620}
                />
              </div>
            ) : (
              <div style={{ textAlign: "center", padding: 80, color: "#555" }}>
                <PlayCircleOutlined style={{ fontSize: 40, marginBottom: 12, display: "block" }} />
                {i18n.language === "zh"
                  ? "先在「执行排料」中运行排料，结果将显示在此处"
                  : "Run nesting first — the marker map will appear here"}
              </div>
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
                {i18n.language === "zh"
                  ? "先运行排料，报告将显示在此处"
                  : "Run nesting first — reports will appear here"}
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}

