import { useEffect, useState } from "react";
import {
  Modal, Form, Input, InputNumber, Select, Button, Space,
  Table, InputNumber as AntInputNumber, Tag, Typography,
  message, Divider, Row, Col,
} from "antd";
import { PlusOutlined, DeleteOutlined, ShoppingOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import type { Fabric, Pattern, Order, OrderPatternItem } from "../../types";

const { Text: _Text } = Typography;

interface Props {
  open: boolean;
  projectId: number;
  fabrics: Fabric[];
  patterns: Pattern[];
  initial?: Order | null;
  onSave: (values: object) => Promise<void>;
  onCancel: () => void;
}

export default function OrderForm({ open, projectId, fabrics, patterns, initial, onSave, onCancel }: Props) {
  const { t, i18n } = useTranslation();
  const [form] = Form.useForm();
  const [orderPatterns, setOrderPatterns] = useState<OrderPatternItem[]>([]);
  const isZh = i18n.language === "zh";

  useEffect(() => {
    if (open) {
      if (initial) {
        form.setFieldsValue({
          name: initial.name,
          fabric_id: initial.fabric_id,
          batch_size: initial.batch_size,
          roll_length_cap_m: initial.roll_length_cap_m,
        });
        setOrderPatterns(
          initial.order_patterns.map((op) => ({
            pattern_id:   op.pattern_id,
            qty_override: op.qty_override ?? undefined,
          }))
        );
      } else {
        form.resetFields();
        setOrderPatterns([]);
      }
    }
  }, [open, initial, form]);

  const addPatternRow = () => {
    const unused = patterns.find((p) => !orderPatterns.find((op) => op.pattern_id === p.id));
    if (!unused) return;
    setOrderPatterns((prev) => [...prev, { pattern_id: unused.id }]);
  };

  const removePatternRow = (idx: number) =>
    setOrderPatterns((prev) => prev.filter((_, i) => i !== idx));

  const updatePatternRow = (idx: number, field: keyof OrderPatternItem, value: number | undefined) =>
    setOrderPatterns((prev) => {
      const n = [...prev];
      n[idx] = { ...n[idx], [field]: value };
      return n;
    });

  const getPatternName = (id: number) => {
    const pat = patterns.find((p) => p.id === id);
    if (!pat) return String(id);
    return isZh && pat.name_zh ? pat.name_zh : pat.name_en;
  };

  const getPatternQty = (id: number) => patterns.find((p) => p.id === id)?.qty_per_unit ?? 1;

  const batchSize = Form.useWatch("batch_size", form) ?? 1;

  const handleFinish = async (values: Record<string, unknown>) => {
    if (orderPatterns.length === 0) {
      message.error(isZh ? "请至少添加一个纸样" : "Add at least one pattern");
      return;
    }
    await onSave({ ...values, project_id: projectId, patterns: orderPatterns });
  };

  return (
    <Modal
      open={open}
      title={
        <Space>
          <div style={{
            width: 28, height: 28,
            background: "linear-gradient(135deg, #059669, #0ea5e9)",
            borderRadius: 6,
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            <ShoppingOutlined style={{ color: "#fff", fontSize: 14 }} />
          </div>
          {initial ? t("order.edit") : t("order.add")}
        </Space>
      }
      onCancel={onCancel}
      footer={null}
      width={700}
    >
      <Form form={form} layout="vertical" onFinish={handleFinish} style={{ marginTop: 16 }}>
        <Form.Item
          name="name"
          label={t("order.name")}
          rules={[{ required: true }]}
          tooltip={t("tooltip.orderName")}
        >
          <Input placeholder={isZh ? "例如：2026春季第1批" : "e.g. Spring 2026 — Batch 1"} />
        </Form.Item>

        <Form.Item
          name="fabric_id"
          label={t("order.fabric")}
          rules={[{ required: true }]}
          tooltip={t("tooltip.orderFabric")}
        >
          <Select placeholder={isZh ? "选择面料" : "Select fabric"}>
            {fabrics.map((f) => (
              <Select.Option key={f.id} value={f.id}>
                {f.name} — {f.usable_width_cm} cm usable
              </Select.Option>
            ))}
          </Select>
        </Form.Item>

        <Row gutter={16}>
          <Col span={12}>
            <Form.Item
              name="batch_size"
              label={t("order.batchSize")}
              rules={[{ required: true }]}
              tooltip={t("tooltip.batchSize")}
            >
              <InputNumber
                min={1}
                style={{ width: "100%" }}
                addonAfter={isZh ? "件" : "pcs"}
              />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              name="roll_length_cap_m"
              label={t("order.rollCap")}
              tooltip={t("tooltip.rollCap")}
            >
              <InputNumber
                min={1}
                style={{ width: "100%" }}
                addonAfter="m"
                placeholder={isZh ? "留空不限" : "blank = unlimited"}
              />
            </Form.Item>
          </Col>
        </Row>

        {/* ── Pattern rows ─────────────────────────────────────── */}
        <Divider
          orientation="left"
          style={{ borderColor: "#1e2d47", color: "#4a6080", fontSize: 12, margin: "4px 0 14px" }}
        >
          {t("order.patterns")}
        </Divider>

        <Button
          size="small"
          icon={<PlusOutlined />}
          onClick={addPatternRow}
          disabled={orderPatterns.length >= patterns.length}
          style={{ marginBottom: 12 }}
        >
          {isZh ? "添加纸样" : "Add Pattern"}
        </Button>

        {orderPatterns.length > 0 && (
          <div
            style={{
              background: "linear-gradient(135deg, #0f1623 0%, #141414 100%)",
              border: "1px solid #1e2d47",
              borderRadius: 8,
              overflow: "hidden",
              marginBottom: 16,
            }}
          >
            <Table
              dataSource={orderPatterns.map((op, i) => ({ ...op, _idx: i }))}
              rowKey="_idx"
              size="small"
              pagination={false}
              columns={[
                {
                  title: isZh ? "纸样" : "Pattern",
                  dataIndex: "pattern_id",
                  render: (id: number, rec: OrderPatternItem & { _idx: number }) => (
                    <Select
                      value={id}
                      size="small"
                      style={{ width: 180 }}
                      onChange={(v) => updatePatternRow(rec._idx, "pattern_id", v)}
                    >
                      {patterns.map((p) => (
                        <Select.Option key={p.id} value={p.id}>
                          <Space size={6}>
                            <span style={{
                              display: "inline-block", width: 8, height: 8,
                              borderRadius: 2, background: p.color,
                            }} />
                            {getPatternName(p.id)}
                          </Space>
                        </Select.Option>
                      ))}
                    </Select>
                  ),
                },
                {
                  title: t("order.qtyOverride"),
                  render: (_: unknown, rec: OrderPatternItem & { _idx: number }) => (
                    <Space size={4}>
                      <Tag style={{
                        background: "rgba(22,119,255,0.1)",
                        border: "1px solid rgba(22,119,255,0.2)",
                        color: "#1677ff",
                      }}>
                        {getPatternQty(rec.pattern_id)} / unit
                      </Tag>
                      <AntInputNumber
                        size="small"
                        placeholder={isZh ? "覆盖" : "override"}
                        min={1}
                        value={rec.qty_override}
                        onChange={(v) => updatePatternRow(rec._idx, "qty_override", v ?? undefined)}
                        style={{ width: 90 }}
                      />
                    </Space>
                  ),
                },
                {
                  title: t("order.totalPieces"),
                  render: (_: unknown, rec: OrderPatternItem) => {
                    const qty = rec.qty_override ?? getPatternQty(rec.pattern_id);
                    return <Tag color="blue">{batchSize * qty} {t("common.pcs")}</Tag>;
                  },
                },
                {
                  title: "",
                  width: 36,
                  render: (_: unknown, rec: OrderPatternItem & { _idx: number }) => (
                    <Button
                      size="small" danger icon={<DeleteOutlined />}
                      onClick={() => removePatternRow(rec._idx)}
                      type="text"
                    />
                  ),
                },
              ]}
            />
          </div>
        )}

        <Form.Item style={{ marginBottom: 0, textAlign: "right" }}>
          <Space>
            <Button onClick={onCancel}>{t("common.cancel")}</Button>
            <Button
              type="primary" htmlType="submit"
              style={{ background: "linear-gradient(135deg, #059669, #0ea5e9)", border: "none" }}
            >
              {t("common.save")}
            </Button>
          </Space>
        </Form.Item>
      </Form>
    </Modal>
  );
}
