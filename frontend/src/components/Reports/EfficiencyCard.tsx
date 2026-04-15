import { Card, Progress, Statistic, Row, Col, Alert, Tag, Typography } from "antd";
import { useTranslation } from "react-i18next";
import type { NestResult } from "../../types";
import { useStore } from "../../store";
import { mToDisplayLength, lengthLabel } from "../../utils/units";

const { Text } = Typography;

interface Props {
  result: NestResult;
}

export default function EfficiencyCard({ result }: Props) {
  const { t } = useTranslation();
  const { unitSystem } = useStore();
  const lLabel = lengthLabel(unitSystem);

  const { efficiency_pct, total_length_cm, total_material_m, filling_suggestions } = result;

  const netDisplay   = mToDisplayLength(total_length_cm / 100, unitSystem);
  const totalDisplay = mToDisplayLength(total_material_m, unitSystem);

  const getColor = (pct: number) => {
    if (pct >= 85) return "#52c41a";
    if (pct >= 75) return "#faad14";
    return "#ff4d4f";
  };

  const statusColor = getColor(efficiency_pct);
  const wasteColor  = efficiency_pct < 75 ? "red" : efficiency_pct < 85 ? "orange" : "green";

  return (
    <Card
      title={t("report.title")}
      style={{ marginBottom: 16 }}
      extra={
        <Tag color={wasteColor}>
          {efficiency_pct >= 85 ? "✓ " : efficiency_pct >= 75 ? "⚠ " : "✗ "}
          {efficiency_pct.toFixed(1)}% {t("report.efficiency")}
        </Tag>
      }
    >
      <Row gutter={24} align="middle">
        <Col span={6}>
          <Progress
            type="circle"
            percent={Math.round(efficiency_pct)}
            strokeColor={statusColor}
            size={100}
            format={(p) => `${p}%`}
          />
        </Col>
        <Col span={18}>
          <Row gutter={16}>
            <Col span={8}>
              <Statistic
                title={t("report.netLength")}
                value={netDisplay.toFixed(2)}
                suffix={lLabel}
                valueStyle={{ fontSize: 18 }}
              />
            </Col>
            <Col span={8}>
              <Statistic
                title={t("report.totalPurchase")}
                value={totalDisplay.toFixed(3)}
                suffix={lLabel}
                valueStyle={{ fontSize: 18, color: "#1677ff" }}
              />
            </Col>
            <Col span={8}>
              <Statistic
                title={t("report.waste")}
                value={(100 - efficiency_pct).toFixed(1)}
                suffix="%"
                valueStyle={{ fontSize: 18, color: efficiency_pct < 75 ? "#ff4d4f" : "#888" }}
              />
            </Col>
          </Row>
        </Col>
      </Row>

      {filling_suggestions.length > 0 && (
        <Alert
          style={{ marginTop: 16 }}
          type="warning"
          message={t("nesting.fillingSuggestions")}
          description={
            <ul style={{ margin: "4px 0 0 0", paddingLeft: 20 }}>
              {filling_suggestions.map((s, i) => (
                <li key={i}><Text style={{ fontSize: 12 }}>{s}</Text></li>
              ))}
            </ul>
          }
          showIcon
        />
      )}
    </Card>
  );
}
