import { useEffect } from "react";
import {
  Modal, Form, Input, InputNumber, Select, Button, Space,
  Divider, Tag, Row, Col, Typography,
} from "antd";
import { ScissorOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import type { Fabric } from "../../types";
import { useStore } from "../../store";
import { cmToDisplay, displayToCm, widthLabel } from "../../utils/units";

const { Text } = Typography;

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
        });
      } else {
        form.resetFields();
        form.setFieldsValue({
          project_id: projectId, fabric_type: "two_way",
          repeat_h_cm: 0, repeat_v_cm: 0, shrinkage_pct: 0, gap_mm: 3,
        });
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial, projectId, unitSystem]);

  const handleFinish = async (values: Record<string, unknown>) => {
    const payload: Partial<Fabric> = {
      ...(values as Partial<Fabric>),
      project_id:      projectId,
      total_width_cm:  displayToCm(Number(values.total_width_cm),  unitSystem),
      usable_width_cm: displayToCm(Number(values.usable_width_cm), unitSystem),
      repeat_h_cm:     displayToCm(Number(values.repeat_h_cm),     unitSystem),
      repeat_v_cm:     displayToCm(Number(values.repeat_v_cm),     unitSystem),
    };
    await onSave(payload);
    form.resetFields();
  };

  const totalWidthDisplay  = Form.useWatch("total_width_cm",  form);
  const usableWidthDisplay = Form.useWatch("usable_width_cm", form);
  const selvedgeCm = totalWidthDisplay && usableWidthDisplay
    ? displayToCm(totalWidthDisplay - usableWidthDisplay, unitSystem) / 2
    : null;
  const selvedgeDisplay = selvedgeCm !== null
    ? cmToDisplay(selvedgeCm, unitSystem).toFixed(2) : "—";

  return (
    <Modal
      open={open}
      title={
        <Space>
          <div style={{
            width: 28, height: 28,
            background: "linear-gradient(135deg, #1677ff, #7c3aed)",
            borderRadius: 6,
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            <ScissorOutlined style={{ color: "#fff", fontSize: 14 }} />
          </div>
          {initial ? t("fabric.edit") : t("fabric.add")}
        </Space>
      }
      onCancel={onCancel}
      footer={null}
      width={640}
    >
      <Form form={form} layout="vertical" onFinish={handleFinish} style={{ marginTop: 16 }}>
        <Form.Item name="project_id" hidden><Input /></Form.Item>

        <Form.Item
          name="name"
          label={t("fabric.name")}
          rules={[{ required: true }]}
          tooltip={t("tooltip.fabricName")}
        >
          <Input placeholder={t("fabric.name") === "Fabric Name"
            ? "e.g. Poly Canvas 150 cm" : "例如：涤纶帆布 150cm"} />
        </Form.Item>

        {/* ── Width section ─────────────────────────────────────── */}
        <div
          style={{
            background: "linear-gradient(135deg, #0f1623 0%, #141414 100%)",
            border: "1px solid #1e2d47",
            borderRadius: 10,
            padding: "14px 16px",
            marginBottom: 16,
          }}
        >
          <Text style={{ color: "#4a6080", fontSize: 11, display: "block", marginBottom: 12 }}>
            ↔ {t("fabric.title") === "Fabric Configuration" ? "Fabric Width" : "面料幅宽"}
          </Text>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="total_width_cm"
                label={`${t("fabric.totalWidth").replace(/\(cm\)|（厘米）/g, "")} (${wLabel})`}
                rules={[{ required: true }]}
                tooltip={t("tooltip.totalWidth")}
                style={{ marginBottom: 0 }}
              >
                <InputNumber
                  min={0.1} max={unitSystem === "imperial" ? 200 : 500}
                  step={0.1} style={{ width: "100%" }} addonAfter={wLabel}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="usable_width_cm"
                label={`${t("fabric.usableWidth").replace(/\(cm\)|（厘米）/g, "")} (${wLabel})`}
                rules={[{ required: true }]}
                tooltip={t("tooltip.usableWidth")}
                style={{ marginBottom: 0 }}
              >
                <InputNumber
                  min={0.1} max={unitSystem === "imperial" ? 200 : 500}
                  step={0.1} style={{ width: "100%" }} addonAfter={wLabel}
                />
              </Form.Item>
            </Col>
          </Row>
          {selvedgeCm !== null && (
            <div style={{ marginTop: 10 }}>
              <Text style={{ color: "#4a6080", fontSize: 11 }}>
                {t("fabric.selvedge")}: {" "}
              </Text>
              <Tag
                style={{
                  background: "rgba(22,119,255,0.1)",
                  border: "1px solid rgba(22,119,255,0.25)",
                  color: "#1677ff",
                }}
              >
                {selvedgeDisplay} {wLabel} {t("fabric.name") === "Fabric Name" ? "per side" : "每侧"}
              </Tag>
            </div>
          )}
        </div>

        <Form.Item
          name="fabric_type"
          label={t("fabric.type")}
          rules={[{ required: true }]}
          tooltip={t("tooltip.fabricType")}
        >
          <Select>
            {FABRIC_TYPES.map((ft) => (
              <Select.Option key={ft} value={ft}>{t(`fabric.type.${ft}`)}</Select.Option>
            ))}
          </Select>
        </Form.Item>

        {/* ── Print repeat section ──────────────────────────────── */}
        <Divider
          orientation="left"
          style={{ borderColor: "#1e2d47", color: "#4a6080", fontSize: 12, margin: "8px 0 16px" }}
        >
          {t("fabric.repeatH").includes("Print") ? "Print Repeat (0 if none)" : "印花循环（无则填0）"}
        </Divider>
        <Row gutter={16}>
          <Col span={12}>
            <Form.Item
              name="repeat_h_cm"
              label={`${t("fabric.repeatH").replace(/\(cm\)|（厘米）/g, "")} (${wLabel})`}
              tooltip={t("tooltip.repeatH")}
            >
              <InputNumber min={0} step={0.1} style={{ width: "100%" }} addonAfter={wLabel} />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              name="repeat_v_cm"
              label={`${t("fabric.repeatV").replace(/\(cm\)|（厘米）/g, "")} (${wLabel})`}
              tooltip={t("tooltip.repeatV")}
            >
              <InputNumber min={0} step={0.1} style={{ width: "100%" }} addonAfter={wLabel} />
            </Form.Item>
          </Col>
        </Row>

        {/* ── Process settings ─────────────────────────────────── */}
        <Divider
          orientation="left"
          style={{ borderColor: "#1e2d47", color: "#4a6080", fontSize: 12, margin: "8px 0 16px" }}
        >
          {t("fabric.shrinkage").includes("Shrinkage") ? "Process Settings" : "工艺参数"}
        </Divider>
        <Row gutter={16}>
          <Col span={12}>
            <Form.Item
              name="shrinkage_pct"
              label={t("fabric.shrinkage")}
              tooltip={t("tooltip.shrinkage")}
            >
              <InputNumber min={0} max={50} style={{ width: "100%" }} addonAfter="%" />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              name="gap_mm"
              label={t("fabric.gap")}
              tooltip={t("tooltip.cuttingGap")}
            >
              <InputNumber min={0} max={20} style={{ width: "100%" }} addonAfter="mm" />
            </Form.Item>
          </Col>
        </Row>

        <Form.Item style={{ marginBottom: 0, textAlign: "right" }}>
          <Space>
            <Button onClick={onCancel}>{t("common.cancel")}</Button>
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
  );
}
