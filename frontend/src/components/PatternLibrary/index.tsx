import { useState, useRef } from "react";
import {
  Card, Button, Space, Table, Tag, Popconfirm, Modal, Form,
  Input, InputNumber, Select, Switch, ColorPicker, Upload, Divider,
  message, Row, Col, Typography,
} from "antd";
import {
  PlusOutlined, EditOutlined, DeleteOutlined, UploadOutlined,
} from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import type { Pattern } from "../../types";
import { createPattern, updatePattern, deletePattern, importDxf } from "../../api";
import PatternPreview from "./PatternPreview";

const { Text } = Typography;

const ROTATION_OPTIONS = ["none", "half", "quarter", "any"] as const;
const PALETTE = ["#4A90D9", "#E74C3C", "#2ECC71", "#F39C12", "#9B59B6", "#1ABC9C", "#E67E22", "#34495E"];

interface Props {
  projectId: number;
  patterns: Pattern[];
  onRefresh: () => void;
}

export default function PatternLibrary({ projectId, patterns, onRefresh }: Props) {
  const { t, i18n } = useTranslation();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Pattern | null>(null);
  const [form] = Form.useForm();
  const [points, setPoints] = useState<[number, number][]>([]);
  const [loading, setLoading] = useState(false);

  const openAdd = () => {
    setEditing(null);
    setPoints([]);
    form.resetFields();
    form.setFieldsValue({ color: PALETTE[0], rotation_allowed: "half", qty_per_unit: 1, mirror_allowed: false });
    setModalOpen(true);
  };

  const openEdit = (pat: Pattern) => {
    setEditing(pat);
    setPoints(pat.polygon_json as [number, number][]);
    form.setFieldsValue({ ...pat });
    setModalOpen(true);
  };

  const handleDelete = async (id: number) => {
    await deletePattern(id);
    onRefresh();
    message.success(t("common.success"));
  };

  const handleDxfUpload = async (file: File) => {
    try {
      setLoading(true);
      const result = await importDxf(file);
      setPoints(result.polygon_json);
      message.success(`Imported ${result.polygon_json.length} vertices, area: ${result.area_cm2.toFixed(1)} cm²`);
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : "DXF import failed");
    } finally {
      setLoading(false);
    }
    return false; // prevent antd auto-upload
  };

  const addPoint = () => {
    setPoints((prev) => [...prev, [0, 0]]);
  };

  const updatePoint = (idx: number, axis: 0 | 1, val: number) => {
    setPoints((prev) => {
      const next = [...prev];
      next[idx] = [...next[idx]] as [number, number];
      next[idx][axis] = val;
      return next;
    });
  };

  const removePoint = (idx: number) => {
    setPoints((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async (values: Partial<Pattern>) => {
    if (points.length < 3) {
      message.error("Pattern needs at least 3 points");
      return;
    }
    const data = { ...values, polygon_json: points, project_id: projectId };
    if (editing) {
      await updatePattern(editing.id, data);
    } else {
      await createPattern(data);
    }
    setModalOpen(false);
    onRefresh();
    message.success(t("common.success"));
  };

  const columns = [
    {
      title: i18n.language === "zh" ? "纸样名称" : "Pattern Name",
      render: (_: unknown, rec: Pattern) => (
        <Space>
          <span
            style={{
              display: "inline-block",
              width: 12,
              height: 12,
              borderRadius: 2,
              background: rec.color,
            }}
          />
          <Text strong>{i18n.language === "zh" && rec.name_zh ? rec.name_zh : rec.name_en}</Text>
        </Space>
      ),
    },
    {
      title: t("pattern.area"),
      dataIndex: "area_cm2",
      render: (v: number) => `${v.toFixed(1)} cm²`,
    },
    {
      title: t("pattern.qtyPerUnit"),
      dataIndex: "qty_per_unit",
    },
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
      title={t("pattern.title")}
      extra={
        <Button type="primary" icon={<PlusOutlined />} onClick={openAdd}>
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
            <div style={{ display: "flex", gap: 24, alignItems: "flex-start" }}>
              <PatternPreview polygon={rec.polygon_json as [number, number][]} color={rec.color} size={120} />
              <div style={{ fontSize: 12, color: "#888" }}>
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
        title={editing ? t("pattern.edit") : t("pattern.add")}
        onCancel={() => setModalOpen(false)}
        footer={null}
        width={700}
      >
        <Form form={form} layout="vertical" onFinish={handleSave}>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="name_en" label={t("pattern.nameEn")} rules={[{ required: true }]}>
                <Input />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="name_zh" label={t("pattern.nameZh")}>
                <Input />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={8}>
              <Form.Item name="grain_angle_deg" label={t("pattern.grainAngle")}>
                <InputNumber min={0} max={360} style={{ width: "100%" }} addonAfter="°" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="rotation_allowed" label={t("pattern.rotation")}>
                <Select>
                  {ROTATION_OPTIONS.map((r) => (
                    <Select.Option key={r} value={r}>{t(`pattern.rotation.${r}`)}</Select.Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="qty_per_unit" label={t("pattern.qtyPerUnit")}>
                <InputNumber min={1} style={{ width: "100%" }} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={8}>
              <Form.Item name="mirror_allowed" label={t("pattern.mirror")} valuePropName="checked">
                <Switch />
              </Form.Item>
            </Col>
            <Col span={16}>
              <Form.Item name="color" label={t("pattern.color")}>
                <Space wrap>
                  {PALETTE.map((c) => (
                    <div
                      key={c}
                      onClick={() => form.setFieldValue("color", c)}
                      style={{
                        width: 24,
                        height: 24,
                        borderRadius: 4,
                        background: c,
                        cursor: "pointer",
                        border: form.getFieldValue("color") === c ? "2px solid #fff" : "2px solid transparent",
                      }}
                    />
                  ))}
                </Space>
              </Form.Item>
            </Col>
          </Row>

          <Divider orientation="left" style={{ fontSize: 13 }}>
            {t("pattern.points")}
          </Divider>

          <Space style={{ marginBottom: 12 }}>
            <Upload
              accept=".dxf"
              showUploadList={false}
              beforeUpload={(f) => handleDxfUpload(f)}
            >
              <Button icon={<UploadOutlined />} loading={loading}>
                {t("pattern.importDxf")}
              </Button>
            </Upload>
            <Button onClick={addPoint}>{t("pattern.addPoint")}</Button>
            <Button danger onClick={() => setPoints([])}>{t("pattern.clearPoints")}</Button>
            {points.length > 0 && (
              <Tag color="blue">{points.length} pts, area: {
                (() => {
                  if (points.length < 3) return "—";
                  let a = 0;
                  for (let i = 0; i < points.length; i++) {
                    const j = (i + 1) % points.length;
                    a += points[i][0] * points[j][1];
                    a -= points[j][0] * points[i][1];
                  }
                  return `${(Math.abs(a) / 2).toFixed(1)} cm²`;
                })()
              }</Tag>
            )}
          </Space>

          {points.length > 0 && (
            <div style={{ maxHeight: 200, overflowY: "auto", marginBottom: 12 }}>
              {points.map((pt, idx) => (
                <Space key={idx} style={{ marginBottom: 4 }}>
                  <Text style={{ color: "#888", minWidth: 24 }}>{idx + 1}.</Text>
                  <InputNumber
                    value={pt[0]} size="small" addonBefore="X"
                    step={0.1}
                    onChange={(v) => updatePoint(idx, 0, v ?? 0)}
                    style={{ width: 120 }}
                  />
                  <InputNumber
                    value={pt[1]} size="small" addonBefore="Y"
                    step={0.1}
                    onChange={(v) => updatePoint(idx, 1, v ?? 0)}
                    style={{ width: 120 }}
                  />
                  <Button size="small" danger onClick={() => removePoint(idx)}>×</Button>
                </Space>
              ))}
            </div>
          )}

          {points.length >= 3 && (
            <PatternPreview polygon={points} color={form.getFieldValue("color") || PALETTE[0]} size={160} />
          )}

          <Form.Item style={{ marginBottom: 0, textAlign: "right", marginTop: 16 }}>
            <Space>
              <Button onClick={() => setModalOpen(false)}>{t("common.cancel")}</Button>
              <Button type="primary" htmlType="submit">{t("common.save")}</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
