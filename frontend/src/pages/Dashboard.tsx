import { useEffect, useState } from "react";
import {
  Row, Col, Card, Button, Typography, Space, Popconfirm, Empty,
  message, Modal, Form, Input, Spin, Tag, Statistic,
} from "antd";
import {
  PlusOutlined, FolderOpenOutlined, DeleteOutlined, EditOutlined,
  ScissorOutlined, ExperimentOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import dayjs from "dayjs";
import type { Project } from "../types";
import { getProjects, createProject, updateProject, deleteProject } from "../api";
import { useStore } from "../store";

const { Title, Text, Paragraph } = Typography;

export default function Dashboard() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { setCurrentProject } = useStore();

  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [form] = Form.useForm();

  const load = async () => {
    try {
      setLoading(true);
      const data = await getProjects();
      setProjects(data);
    } catch (err) {
      message.error("Failed to load projects");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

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

  const handleSave = async (values: Partial<Project>) => {
    if (editing) {
      await updateProject(editing.id, values);
    } else {
      await createProject(values);
    }
    setModalOpen(false);
    load();
    message.success(t("common.success"));
  };

  const handleDelete = async (id: number, e?: React.MouseEvent) => {
    e?.stopPropagation();
    await deleteProject(id);
    load();
    message.success(t("common.success"));
  };

  const openProject = (p: Project) => {
    setCurrentProject(p);
    navigate(`/project/${p.id}`);
  };

  return (
    <div style={{ padding: 32, maxWidth: 1200, margin: "0 auto" }}>
      {/* Hero header */}
      <div style={{ marginBottom: 40 }}>
        <Space align="center" size={16}>
          <ScissorOutlined style={{ fontSize: 40, color: "#1677ff" }} />
          <div>
            <Title level={2} style={{ margin: 0 }}>{t("app.title")}</Title>
            <Text style={{ color: "#888" }}>{t("app.subtitle")}</Text>
          </div>
        </Space>
      </div>

      {/* Stats row */}
      <Row gutter={16} style={{ marginBottom: 32 }}>
        {[
          { title: i18n.language === "zh" ? "总项目数" : "Total Projects", value: projects.length, icon: <FolderOpenOutlined /> },
          { title: i18n.language === "zh" ? "算法精度" : "Algorithm", value: "NFP + SA", icon: <ExperimentOutlined /> },
          { title: i18n.language === "zh" ? "支持格式" : "File Formats", value: "DXF · SVG · Manual", icon: <ScissorOutlined /> },
        ].map((stat, i) => (
          <Col span={8} key={i}>
            <Card style={{ background: "#141414", border: "1px solid #303030" }}>
              <Statistic
                title={<Text style={{ color: "#888" }}>{stat.title}</Text>}
                value={stat.value}
                prefix={<span style={{ color: "#1677ff" }}>{stat.icon}</span>}
              />
            </Card>
          </Col>
        ))}
      </Row>

      {/* Projects grid */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
        <Title level={4} style={{ margin: 0 }}>{t("nav.projects")}</Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          {t("nav.newProject")}
        </Button>
      </div>

      {loading ? (
        <div style={{ textAlign: "center", padding: 80 }}><Spin size="large" /></div>
      ) : projects.length === 0 ? (
        <Empty
          description={
            <Space direction="vertical">
              <Text>{i18n.language === "zh" ? "暂无项目，点击新建开始" : "No projects yet. Create one to get started."}</Text>
              <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
                {t("nav.newProject")}
              </Button>
            </Space>
          }
          style={{ padding: 80 }}
        />
      ) : (
        <Row gutter={[16, 16]}>
          {projects.map((p) => (
            <Col xs={24} sm={12} lg={8} key={p.id}>
              <Card
                hoverable
                onClick={() => openProject(p)}
                style={{ background: "#141414", border: "1px solid #303030", cursor: "pointer" }}
                actions={[
                  <Button
                    key="edit"
                    type="text"
                    icon={<EditOutlined />}
                    onClick={(e) => openEdit(p, e)}
                    size="small"
                  >
                    {t("common.edit")}
                  </Button>,
                  <Popconfirm
                    key="del"
                    title={t("project.confirmDelete")}
                    onConfirm={(e) => handleDelete(p.id, e as unknown as React.MouseEvent)}
                    onCancel={(e) => e?.stopPropagation()}
                  >
                    <Button
                      type="text"
                      danger
                      icon={<DeleteOutlined />}
                      size="small"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {t("common.delete")}
                    </Button>
                  </Popconfirm>,
                ]}
              >
                <Card.Meta
                  avatar={<FolderOpenOutlined style={{ fontSize: 28, color: "#1677ff" }} />}
                  title={<Text strong>{p.name}</Text>}
                  description={
                    <Space direction="vertical" size={4} style={{ width: "100%" }}>
                      <Paragraph
                        style={{ color: "#888", fontSize: 12, margin: 0 }}
                        ellipsis={{ rows: 2 }}
                      >
                        {i18n.language === "zh" ? p.description_zh || p.description_en : p.description_en || p.description_zh || "—"}
                      </Paragraph>
                      <Text style={{ color: "#555", fontSize: 11 }}>
                        {dayjs(p.updated_at).format("YYYY-MM-DD HH:mm")}
                      </Text>
                    </Space>
                  }
                />
              </Card>
            </Col>
          ))}
        </Row>
      )}

      {/* Create / Edit modal */}
      <Modal
        open={modalOpen}
        title={editing ? t("project.edit") : t("project.create")}
        onCancel={() => setModalOpen(false)}
        footer={null}
        width={500}
      >
        <Form form={form} layout="vertical" onFinish={handleSave}>
          <Form.Item name="name" label={t("project.name")} rules={[{ required: true }]}>
            <Input placeholder="e.g. Spring Collection 2026 / 2026春季系列" />
          </Form.Item>
          <Form.Item name="description_en" label={t("project.descriptionEn")}>
            <Input.TextArea rows={2} />
          </Form.Item>
          <Form.Item name="description_zh" label={t("project.descriptionZh")}>
            <Input.TextArea rows={2} />
          </Form.Item>
          <Form.Item style={{ textAlign: "right", marginBottom: 0 }}>
            <Space>
              <Button onClick={() => setModalOpen(false)}>{t("common.cancel")}</Button>
              <Button type="primary" htmlType="submit">{t("common.save")}</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
