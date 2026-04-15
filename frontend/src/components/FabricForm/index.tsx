import { useEffect } from "react";
import {
  Modal, Form, Input, InputNumber, Select, Button, Space, Divider, Tag, Row, Col,
} from "antd";
import { useTranslation } from "react-i18next";
import type { Fabric } from "../../types";

interface FabricFormProps {
  open: boolean;
  projectId: number;
  initial?: Fabric | null;
  onSave: (values: Partial<Fabric>) => Promise<void>;
  onCancel: () => void;
}

const FABRIC_TYPES = ["one_way", "two_way", "mirrored"] as const;

export default function FabricForm({ open, projectId, initial, onSave, onCancel }: FabricFormProps) {
  const { t } = useTranslation();
  const [form] = Form.useForm();

  useEffect(() => {
    if (open) {
      if (initial) {
        form.setFieldsValue(initial);
      } else {
        form.resetFields();
        form.setFieldsValue({
          project_id: projectId,
          fabric_type: "two_way",
          repeat_h_cm: 0,
          repeat_v_cm: 0,
          shrinkage_pct: 0,
          gap_mm: 3,
        });
      }
    }
  }, [open, initial, projectId, form]);

  const handleFinish = async (values: Partial<Fabric>) => {
    await onSave({ ...values, project_id: projectId });
    form.resetFields();
  };

  const totalWidth = Form.useWatch("total_width_cm", form);
  const usableWidth = Form.useWatch("usable_width_cm", form);
  const selvedge = totalWidth && usableWidth ? ((totalWidth - usableWidth) / 2).toFixed(1) : "-";

  return (
    <Modal
      open={open}
      title={initial ? t("fabric.edit") : t("fabric.add")}
      onCancel={onCancel}
      footer={null}
      width={600}
    >
      <Form form={form} layout="vertical" onFinish={handleFinish}>
        <Form.Item name="project_id" hidden>
          <Input />
        </Form.Item>

        <Form.Item name="name" label={t("fabric.name")} rules={[{ required: true }]}>
          <Input placeholder="Fabric A / 面料A" />
        </Form.Item>

        <Row gutter={16}>
          <Col span={12}>
            <Form.Item name="total_width_cm" label={t("fabric.totalWidth")} rules={[{ required: true }]}>
              <InputNumber min={1} max={500} style={{ width: "100%" }} addonAfter="cm" />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name="usable_width_cm" label={t("fabric.usableWidth")} rules={[{ required: true }]}>
              <InputNumber min={1} max={500} style={{ width: "100%" }} addonAfter="cm" />
            </Form.Item>
          </Col>
        </Row>

        <Form.Item label={t("fabric.selvedge")}>
          <Tag color="blue">{selvedge} cm</Tag>
          <span style={{ color: "#888", fontSize: 12 }}> (auto-calculated)</span>
        </Form.Item>

        <Form.Item name="fabric_type" label={t("fabric.type")} rules={[{ required: true }]}>
          <Select>
            {FABRIC_TYPES.map((ft) => (
              <Select.Option key={ft} value={ft}>
                {t(`fabric.type.${ft}`)}
              </Select.Option>
            ))}
          </Select>
        </Form.Item>

        <Divider style={{ margin: "12px 0" }} />

        <Row gutter={16}>
          <Col span={12}>
            <Form.Item name="repeat_h_cm" label={t("fabric.repeatH")}>
              <InputNumber min={0} style={{ width: "100%" }} addonAfter="cm" />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name="repeat_v_cm" label={t("fabric.repeatV")}>
              <InputNumber min={0} style={{ width: "100%" }} addonAfter="cm" />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={16}>
          <Col span={12}>
            <Form.Item name="shrinkage_pct" label={t("fabric.shrinkage")}>
              <InputNumber min={0} max={50} style={{ width: "100%" }} addonAfter="%" />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name="gap_mm" label={t("fabric.gap")}>
              <InputNumber min={0} max={20} style={{ width: "100%" }} addonAfter="mm" />
            </Form.Item>
          </Col>
        </Row>

        <Form.Item style={{ marginBottom: 0, textAlign: "right" }}>
          <Space>
            <Button onClick={onCancel}>{t("common.cancel")}</Button>
            <Button type="primary" htmlType="submit">
              {t("common.save")}
            </Button>
          </Space>
        </Form.Item>
      </Form>
    </Modal>
  );
}
