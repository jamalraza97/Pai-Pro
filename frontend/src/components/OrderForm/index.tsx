import { useEffect, useState } from "react";
import {
  Modal, Form, Input, InputNumber, Select, Button, Space,
  Table, InputNumber as AntInputNumber, Tag, Typography, message,
} from "antd";
import { PlusOutlined, DeleteOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import type { Fabric, Pattern, Order, OrderPatternItem } from "../../types";

const { Text } = Typography;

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
            pattern_id: op.pattern_id,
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

  const removePatternRow = (idx: number) => {
    setOrderPatterns((prev) => prev.filter((_, i) => i !== idx));
  };

  const updatePatternRow = (idx: number, field: keyof OrderPatternItem, value: number | undefined) => {
    setOrderPatterns((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], [field]: value };
      return next;
    });
  };

  const getPatternName = (id: number) => {
    const pat = patterns.find((p) => p.id === id);
    if (!pat) return String(id);
    return i18n.language === "zh" && pat.name_zh ? pat.name_zh : pat.name_en;
  };

  const getPatternQty = (id: number) => patterns.find((p) => p.id === id)?.qty_per_unit ?? 1;

  const batchSize = Form.useWatch("batch_size", form) ?? 1;

  const handleFinish = async (values: Record<string, unknown>) => {
    if (orderPatterns.length === 0) {
      message.error("Add at least one pattern / 请至少添加一个纸样");
      return;
    }
    await onSave({ ...values, project_id: projectId, patterns: orderPatterns });
  };

  return (
    <Modal
      open={open}
      title={initial ? t("order.edit") : t("order.add")}
      onCancel={onCancel}
      footer={null}
      width={680}
    >
      <Form form={form} layout="vertical" onFinish={handleFinish}>
        <Form.Item name="name" label={t("order.name")} rules={[{ required: true }]}>
          <Input placeholder="Spring Run 2026 / 2026春季批次" />
        </Form.Item>

        <Space style={{ width: "100%" }} direction="vertical" size={0}>
          <Form.Item name="fabric_id" label={t("order.fabric")} rules={[{ required: true }]}>
            <Select>
              {fabrics.map((f) => (
                <Select.Option key={f.id} value={f.id}>
                  {f.name} — {f.usable_width_cm}cm wide, {f.fabric_type}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>
        </Space>

        <Space size={16}>
          <Form.Item name="batch_size" label={t("order.batchSize")} rules={[{ required: true }]}>
            <InputNumber min={1} style={{ width: 140 }} />
          </Form.Item>
          <Form.Item name="roll_length_cap_m" label={t("order.rollCap")}>
            <InputNumber min={1} style={{ width: 140 }} addonAfter="m" />
          </Form.Item>
        </Space>

        {/* Pattern rows */}
        <div style={{ marginBottom: 8 }}>
          <Space style={{ marginBottom: 8 }}>
            <Text strong>{t("order.patterns")}</Text>
            <Button
              size="small"
              icon={<PlusOutlined />}
              onClick={addPatternRow}
              disabled={orderPatterns.length >= patterns.length}
            >
              {t("common.save") === "Save" ? "Add" : "添加"}
            </Button>
          </Space>

          {orderPatterns.length > 0 && (
            <Table
              dataSource={orderPatterns.map((op, i) => ({ ...op, _idx: i }))}
              rowKey="_idx"
              size="small"
              pagination={false}
              columns={[
                {
                  title: t("order.patterns"),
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
                          {getPatternName(p.id)}
                        </Select.Option>
                      ))}
                    </Select>
                  ),
                },
                {
                  title: t("order.qtyOverride"),
                  render: (_, rec: OrderPatternItem & { _idx: number }) => (
                    <Space size={4}>
                      <Tag>{getPatternQty(rec.pattern_id)} / unit</Tag>
                      <AntInputNumber
                        size="small"
                        placeholder="override"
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
                  render: (_, rec: OrderPatternItem) => {
                    const qty = rec.qty_override ?? getPatternQty(rec.pattern_id);
                    return <Tag color="blue">{batchSize * qty} {t("common.pcs")}</Tag>;
                  },
                },
                {
                  title: "",
                  render: (_, rec: OrderPatternItem & { _idx: number }) => (
                    <Button size="small" danger icon={<DeleteOutlined />} onClick={() => removePatternRow(rec._idx)} />
                  ),
                },
              ]}
            />
          )}
        </div>

        <Form.Item style={{ marginBottom: 0, textAlign: "right" }}>
          <Space>
            <Button onClick={onCancel}>{t("common.cancel")}</Button>
            <Button type="primary" htmlType="submit">{t("common.save")}</Button>
          </Space>
        </Form.Item>
      </Form>
    </Modal>
  );
}
