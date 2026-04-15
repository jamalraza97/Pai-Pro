import { useEffect } from "react";
import {
  Modal, Form, Input, InputNumber, Select, Button, Space, Divider, Tag, Row, Col,
} from "antd";
import { useTranslation } from "react-i18next";
import type { Fabric } from "../../types";
import { useStore } from "../../store";
import { cmToDisplay, displayToCm, widthLabel } from "../../utils/units";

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
  const { unitSystem } = useStore();
  const wLabel = widthLabel(unitSystem);

  // Convert a cm value to the display unit for the form
  const toForm = (cm: number) => parseFloat(cmToDisplay(cm, unitSystem).toFixed(4));

  useEffect(() => {
    if (open) {
      if (initial) {
        form.setFieldsValue({
          ...initial,
          total_width_cm:  toForm(initial.total_width_cm),
          usable_width_cm: toForm(initial.usable_width_cm),
          repeat_h_cm:     toForm(initial.repeat_h_cm),
          repeat_v_cm:     toForm(initial.repeat_v_cm),
          // gap_mm stays in mm regardless of unit system
        });
      } else {
        form.resetFields();
        form.setFieldsValue({
          project_id:  projectId,
          fabric_type: "two_way",
          repeat_h_cm: 0,
          repeat_v_cm: 0,
          shrinkage_pct: 0,
          gap_mm: 3,
        });
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial, projectId, unitSystem]);

  const handleFinish = async (values: Record<string, unknown>) => {
    // Convert display-unit values back to cm before saving
    const payload: Partial<Fabric> = {
      ...(values as Partial<Fabric>),
      project_id:      projectId,
      total_width_cm:  displayToCm(Number(values.total_width_cm),  unitSystem),
      usable_width_cm: displayToCm(Number(values.usable_width_cm), unitSystem),
      repeat_h_cm:     displayToCm(Number(values.repeat_h_cm),     unitSystem),
      repeat_v_cm:     displayToCm(Number(values.repeat_v_cm),     unitSystem),
      // gap_mm and shrinkage_pct are unit-independent
    };
    await onSave(payload);
    form.resetFields();
  };

  const totalWidthDisplay = Form.useWatch("total_width_cm", form);
  const usableWidthDisplay = Form.useWatch("usable_width_cm", form);
  const selvedgeCm =
    totalWidthDisplay && usableWidthDisplay
      ? displayToCm(totalWidthDisplay - usableWidthDisplay, unitSystem) / 2
      : null;
  const selvedgeDisplay =
    selvedgeCm !== null ? cmToDisplay(selvedgeCm, unitSystem).toFixed(2) : "-";

  return (
    <Modal
      open={open}
      title={initial ? t("fabric.edit") : t("fabric.add")}
      onCancel={onCancel}
      footer={null}
      width={620}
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
            <Form.Item
              name="total_width_cm"
              label={`${t("fabric.totalWidth").replace(/\(cm\)|（厘米）/g, "")} (${wLabel})`}
              rules={[{ required: true }]}
            >
              <InputNumber min={0.1} max={unitSystem === "imperial" ? 200 : 500} step={0.1} style={{ width: "100%" }} addonAfter={wLabel} />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              name="usable_width_cm"
              label={`${t("fabric.usableWidth").replace(/\(cm\)|（厘米）/g, "")} (${wLabel})`}
              rules={[{ required: true }]}
            >
              <InputNumber min={0.1} max={unitSystem === "imperial" ? 200 : 500} step={0.1} style={{ width: "100%" }} addonAfter={wLabel} />
            </Form.Item>
          </Col>
        </Row>

        <Form.Item label={t("fabric.selvedge")}>
          <Tag color="blue">{selvedgeDisplay} {wLabel}</Tag>
          <span style={{ color: "#888", fontSize: 12 }}> (auto-calculated per side)</span>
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
            <Form.Item
              name="repeat_h_cm"
              label={`${t("fabric.repeatH").replace(/\(cm\)|（厘米）/g, "")} (${wLabel})`}
            >
              <InputNumber min={0} step={0.1} style={{ width: "100%" }} addonAfter={wLabel} />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              name="repeat_v_cm"
              label={`${t("fabric.repeatV").replace(/\(cm\)|（厘米）/g, "")} (${wLabel})`}
            >
              <InputNumber min={0} step={0.1} style={{ width: "100%" }} addonAfter={wLabel} />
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
