import {
  Row, Col, Card, Button, Typography, Space, Popconfirm, Empty,
  message, Modal, Form, Input, Tag, Tooltip,
} from "antd";
import {
  PlusOutlined, FolderOpenOutlined, DeleteOutlined, EditOutlined,
  ScissorOutlined, ExperimentOutlined, DatabaseOutlined,
  RightOutlined, QuestionCircleOutlined,
} from "@ant-design/icons";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import dayjs from "dayjs";
import type { Project } from "../types";
import { useStore } from "../store";

const { Title, Text, Paragraph } = Typography;

const STAT_CONFIGS = [
  { gradFrom: "#1677ff", gradTo: "#7c3aed", icon: <FolderOpenOutlined /> },
  { gradFrom: "#059669", gradTo: "#0ea5e9", icon: <ExperimentOutlined /> },
  { gradFrom: "#9333ea", gradTo: "#ec4899", icon: <DatabaseOutlined /> },
];

export default function Dashboard() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const {
    projects, createProject, updateProject, deleteProject, setCurrentProject,
  } = useStore();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing,   setEditing]   = useState<Project | null>(null);
  const [form] = Form.useForm();

  const isZh = i18n.language === "zh";

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    setModalOpen(true);
  };

  const openEdit = (p: Project, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditing(p);
    form.setFieldsValue({ name: p.name, description_en: p.description_en, description_zh: p.description_zh });
    setModalOpen(true);
  };

  const handleSave = (values: Pick<Project, "name" | "description_en" | "description_zh">) => {
    if (editing) updateProject(editing.id, values);
    else         createProject(values);
    setModalOpen(false);
    message.success(t("common.success"));
  };

  const handleDelete = (id: number, e?: React.MouseEvent) => {
    e?.stopPropagation();
    deleteProject(id);
    message.success(t("common.success"));
  };

  const openProject = (p: Project) => {
    setCurrentProject(p);
    navigate(`/project/${p.id}`);
  };

  const stats = [
    { title: isZh ? "总项目数" : "Total Projects", value: projects.length },
    { title: isZh ? "算法精度" : "Algorithm",       value: "BL + SA" },
    { title: isZh ? "数据存储" : "Storage",          value: isZh ? "本地浏览器" : "Local Browser" },
  ];

  return (
    <div style={{ padding: 36, maxWidth: 1200, margin: "0 auto" }} className="pb-fade-in">

      {/* ── Hero ─────────────────────────────────────────────────────── */}
      <div
        style={{
          marginBottom: 40,
          padding: "32px 36px",
          background: "linear-gradient(135deg, #0c1220 0%, #111827 50%, #1a1030 100%)",
          borderRadius: 16,
          border: "1px solid #1e2d47",
          position: "relative",
          overflow: "hidden",
        }}
      >
        {/* Background glow blob */}
        <div style={{
          position: "absolute", top: -40, right: -40,
          width: 200, height: 200,
          background: "radial-gradient(circle, rgba(22,119,255,0.12) 0%, transparent 70%)",
          pointerEvents: "none",
        }} />
        <div style={{
          position: "absolute", bottom: -40, left: 80,
          width: 150, height: 150,
          background: "radial-gradient(circle, rgba(124,58,237,0.08) 0%, transparent 70%)",
          pointerEvents: "none",
        }} />

        <Space align="center" size={20}>
          <div style={{
            width: 60, height: 60,
            background: "linear-gradient(135deg, #1677ff, #7c3aed)",
            borderRadius: 16,
            display: "flex", alignItems: "center", justifyContent: "center",
            boxShadow: "0 8px 28px rgba(22,119,255,0.35)",
          }}>
            <ScissorOutlined style={{ color: "#fff", fontSize: 28 }} />
          </div>
          <div>
            <Title
              level={2}
              className="pb-gradient-text"
              style={{ margin: 0, fontSize: 30 }}
            >
              {t("app.title")}
            </Title>
            <Text style={{ color: "#4a6080", fontSize: 13 }}>
              {t("app.subtitle")}
            </Text>
          </div>
        </Space>
      </div>

      {/* ── Stats ────────────────────────────────────────────────────── */}
      <Row gutter={[16, 16]} style={{ marginBottom: 36 }}>
        {stats.map((stat, i) => {
          const cfg = STAT_CONFIGS[i];
          return (
            <Col span={8} key={i}>
              <Card
                style={{
                  background: "linear-gradient(135deg, #0f1623 0%, #141414 100%)",
                  border: "1px solid #1e2d47",
                  borderTop: `2px solid ${cfg.gradFrom}`,
                  borderRadius: 12,
                }}
              >
                <Space size={16}>
                  <div
                    className="pb-icon-box"
                    style={{
                      width: 46, height: 46,
                      background: `linear-gradient(135deg, ${cfg.gradFrom}25, ${cfg.gradTo}20)`,
                      border: `1px solid ${cfg.gradFrom}44`,
                      color: cfg.gradFrom,
                    }}
                  >
                    {cfg.icon}
                  </div>
                  <div>
                    <Text style={{ color: "#4a6080", fontSize: 11, display: "block", marginBottom: 2 }}>
                      {stat.title}
                    </Text>
                    <Text strong style={{ fontSize: 20, lineHeight: 1 }}>
                      {stat.value}
                    </Text>
                  </div>
                </Space>
              </Card>
            </Col>
          );
        })}
      </Row>

      {/* ── Projects header ──────────────────────────────────────────── */}
      <div
        style={{
          display: "flex", justifyContent: "space-between",
          alignItems: "center", marginBottom: 20,
        }}
      >
        <div className="pb-section-header" style={{ marginBottom: 0 }}>
          <Title level={4} style={{ margin: 0 }}>{t("nav.projects")}</Title>
        </div>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={openCreate}
          style={{
            background: "linear-gradient(135deg, #1677ff, #7c3aed)",
            border: "none",
            boxShadow: "0 4px 14px rgba(22,119,255,0.3)",
          }}
        >
          {t("nav.newProject")}
        </Button>
      </div>

      {/* ── Project cards ────────────────────────────────────────────── */}
      {projects.length === 0 ? (
        <div
          style={{
            textAlign: "center", padding: 80,
            background: "linear-gradient(135deg, #0f1623 0%, #141414 100%)",
            border: "1px dashed #1e2d47", borderRadius: 16,
          }}
        >
          <Empty
            description={
              <Space direction="vertical">
                <Text style={{ color: "#4a6080" }}>
                  {isZh ? "暂无项目，点击新建开始" : "No projects yet. Create one to get started."}
                </Text>
                <Button
                  type="primary" icon={<PlusOutlined />} onClick={openCreate}
                  style={{ background: "linear-gradient(135deg, #1677ff, #7c3aed)", border: "none" }}
                >
                  {t("nav.newProject")}
                </Button>
              </Space>
            }
          />
        </div>
      ) : (
        <Row gutter={[16, 16]}>
          {projects.map((p, idx) => {
            const colors = ["#1677ff", "#7c3aed", "#059669", "#dc2626", "#d97706"];
            const accent = colors[idx % colors.length];
            return (
              <Col xs={24} sm={12} lg={8} key={p.id}>
                <Card
                  hoverable={false}
                  onClick={() => openProject(p)}
                  className="pb-card-accent pb-hover-glow"
                  style={{
                    background: "linear-gradient(135deg, #0f1623 0%, #141414 100%)",
                    border: "1px solid #1e2d47",
                    borderRadius: 12,
                    cursor: "pointer",
                    position: "relative",
                    overflow: "hidden",
                  }}
                  actions={[
                    <Button
                      key="edit" type="text" icon={<EditOutlined />}
                      onClick={(e) => openEdit(p, e)} size="small"
                      style={{ color: "#4a6080" }}
                    >
                      {t("common.edit")}
                    </Button>,
                    <Popconfirm
                      key="del" title={t("project.confirmDelete")}
                      onConfirm={(e) => handleDelete(p.id, e as unknown as React.MouseEvent)}
                      onCancel={(e) => e?.stopPropagation()}
                    >
                      <Button
                        type="text" danger icon={<DeleteOutlined />} size="small"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {t("common.delete")}
                      </Button>
                    </Popconfirm>,
                  ]}
                >
                  {/* Top gradient accent override for per-card color */}
                  <div style={{
                    position: "absolute", top: 0, left: 0, right: 0, height: 2,
                    background: `linear-gradient(90deg, ${accent}, ${accent}88)`,
                  }} />

                  <Card.Meta
                    avatar={
                      <div style={{
                        width: 40, height: 40, borderRadius: 10, flexShrink: 0, marginTop: 4,
                        background: `linear-gradient(135deg, ${accent}22, ${accent}11)`,
                        border: `1px solid ${accent}44`,
                        display: "flex", alignItems: "center", justifyContent: "center",
                        color: accent,
                      }}>
                        <FolderOpenOutlined style={{ fontSize: 18 }} />
                      </div>
                    }
                    title={
                      <Space style={{ width: "100%", justifyContent: "space-between" }}>
                        <Text strong style={{ fontSize: 15 }}>{p.name}</Text>
                        <RightOutlined style={{ color: "#2a3a50", fontSize: 12 }} />
                      </Space>
                    }
                    description={
                      <Space direction="vertical" size={6} style={{ width: "100%" }}>
                        <Paragraph
                          style={{ color: "#4a6080", fontSize: 12, margin: 0 }}
                          ellipsis={{ rows: 2 }}
                        >
                          {isZh ? p.description_zh || p.description_en : p.description_en || p.description_zh || "—"}
                        </Paragraph>
                        <Tag
                          style={{
                            background: `${accent}15`,
                            border: `1px solid ${accent}33`,
                            color: accent,
                            fontSize: 10, borderRadius: 4,
                          }}
                        >
                          {dayjs(p.updated_at).format("YYYY-MM-DD")}
                        </Tag>
                      </Space>
                    }
                  />
                </Card>
              </Col>
            );
          })}
        </Row>
      )}

      {/* ── Create / Edit modal ──────────────────────────────────────── */}
      <Modal
        open={modalOpen}
        title={
          <Space>
            <div style={{
              width: 28, height: 28,
              background: "linear-gradient(135deg, #1677ff, #7c3aed)",
              borderRadius: 6,
              display: "flex", alignItems: "center", justifyContent: "center",
            }}>
              <FolderOpenOutlined style={{ color: "#fff", fontSize: 14 }} />
            </div>
            {editing ? t("project.edit") : t("project.create")}
          </Space>
        }
        onCancel={() => setModalOpen(false)}
        footer={null}
        width={500}
      >
        <Form form={form} layout="vertical" onFinish={handleSave} style={{ marginTop: 16 }}>
          <Form.Item
            name="name"
            label={t("project.name")}
            rules={[{ required: true }]}
            tooltip={<Tooltip title={t("tooltip.orderName")}><QuestionCircleOutlined style={{ color: "#1677ff" }} /></Tooltip>}
          >
            <Input placeholder={isZh ? "例如：2026春季系列" : "e.g. Spring Collection 2026"} />
          </Form.Item>
          <Form.Item
            name="description_en"
            label={t("project.descriptionEn")}
            tooltip={<Tooltip title={t("tooltip.patternNameEn")}><QuestionCircleOutlined style={{ color: "#1677ff" }} /></Tooltip>}
          >
            <Input.TextArea rows={2} placeholder="Optional English description" />
          </Form.Item>
          <Form.Item
            name="description_zh"
            label={t("project.descriptionZh")}
            tooltip={<Tooltip title={t("tooltip.patternNameZh")}><QuestionCircleOutlined style={{ color: "#1677ff" }} /></Tooltip>}
          >
            <Input.TextArea rows={2} placeholder="可选中文描述" />
          </Form.Item>
          <Form.Item style={{ textAlign: "right", marginBottom: 0 }}>
            <Space>
              <Button onClick={() => setModalOpen(false)}>{t("common.cancel")}</Button>
              <Button
                type="primary" htmlType="submit"
                style={{ background: "linear-gradient(135deg, #1677ff, #7c3aed)", border: "none" }}
              >
                {t("common.save")}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
