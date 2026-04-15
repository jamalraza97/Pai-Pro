import { Card, Table, Button, Space, Divider, Typography, Tag } from "antd";
import { DownloadOutlined, FilePdfOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import type { NestResult, Order, Fabric } from "../../types";
import { exportBomUrl, exportPdfUrl } from "../../api";

const { Text, Title } = Typography;

interface Props {
  result: NestResult;
  order: Order;
  fabric: Fabric;
}

export default function BOMCard({ result, order, fabric }: Props) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;

  const netM = result.total_length_cm / 100;
  const shrinkAddM = netM * (fabric.shrinkage_pct / 100);
  const totalM = result.total_material_m;
  const wasteP = (100 - result.efficiency_pct).toFixed(1);

  const patternRows = order.order_patterns.map((op) => {
    const qty = op.qty_override ?? op.pattern.qty_per_unit;
    const totalPcs = order.batch_size * qty;
    const name = lang === "zh" && op.pattern.name_zh ? op.pattern.name_zh : op.pattern.name_en;
    return { key: op.id, name, qty, totalPcs, area: op.pattern.area_cm2 };
  });

  return (
    <Card
      title={t("report.bom")}
      extra={
        <Space>
          <Button
            icon={<DownloadOutlined />}
            size="small"
            href={exportBomUrl(result.run_id, lang)}
            target="_blank"
          >
            {t("report.exportBom")}
          </Button>
          <Button
            icon={<FilePdfOutlined />}
            size="small"
            type="primary"
            href={exportPdfUrl(result.run_id, lang)}
            target="_blank"
          >
            {t("report.exportPdf")}
          </Button>
        </Space>
      }
    >
      {/* Header block */}
      <div
        style={{
          background: "#141414",
          border: "1px solid #303030",
          borderRadius: 6,
          padding: "12px 16px",
          marginBottom: 16,
          fontFamily: "monospace",
          fontSize: 13,
        }}
      >
        <Title level={5} style={{ margin: "0 0 8px 0" }}>
          {lang === "zh" ? `订单：${order.name}` : `Order: ${order.name}`}
        </Title>
        <Text style={{ color: "#888" }}>
          {lang === "zh"
            ? `批量：${order.batch_size} 件 ｜ 面料：${fabric.name}（幅宽 ${fabric.usable_width_cm} cm）`
            : `Batch: ${order.batch_size} units | Fabric: ${fabric.name} (${fabric.usable_width_cm} cm wide)`}
        </Text>

        <Divider style={{ margin: "12px 0", borderColor: "#303030" }} />

        <Space direction="vertical" size={2}>
          <Space>
            <Text style={{ color: "#888", minWidth: 200 }}>
              {lang === "zh" ? "净用料长度：" : "Net length required:"}
            </Text>
            <Text strong>{netM.toFixed(2)} m</Text>
          </Space>
          <Space>
            <Text style={{ color: "#888", minWidth: 200 }}>
              {lang === "zh"
                ? `+ 缩水率 (${fabric.shrinkage_pct}%)：`
                : `+ Shrinkage (${fabric.shrinkage_pct}%):`}
            </Text>
            <Text strong>+ {shrinkAddM.toFixed(2)} m</Text>
          </Space>
          <Divider style={{ margin: "6px 0", borderColor: "#303030" }} />
          <Space>
            <Text style={{ color: "#1677ff", fontWeight: 700, minWidth: 200 }}>
              {lang === "zh" ? "采购总量：" : "Total to purchase:"}
            </Text>
            <Text strong style={{ color: "#1677ff", fontSize: 16 }}>
              {totalM.toFixed(3)} m
            </Text>
          </Space>
        </Space>

        <Divider style={{ margin: "12px 0", borderColor: "#303030" }} />

        <Space size={24}>
          <Space>
            <Text style={{ color: "#888" }}>{t("report.efficiency")}:</Text>
            <Tag color={result.efficiency_pct >= 85 ? "green" : result.efficiency_pct >= 75 ? "orange" : "red"}>
              {result.efficiency_pct.toFixed(1)}%
            </Tag>
          </Space>
          <Space>
            <Text style={{ color: "#888" }}>{t("report.waste")}:</Text>
            <Tag color="default">{wasteP}%</Tag>
          </Space>
        </Space>
      </div>

      {/* Pattern breakdown */}
      <Title level={5} style={{ marginBottom: 8 }}>{t("report.patternBreakdown")}</Title>
      <Table
        dataSource={patternRows}
        size="small"
        pagination={false}
        columns={[
          { title: lang === "zh" ? "纸样名称" : "Pattern", dataIndex: "name" },
          { title: lang === "zh" ? "每件数量" : "Qty/unit", dataIndex: "qty" },
          {
            title: lang === "zh" ? "总片数" : "Total pieces",
            dataIndex: "totalPcs",
            render: (v: number) => <Tag color="blue">{v} {t("common.pcs")}</Tag>,
          },
          {
            title: lang === "zh" ? "面积" : "Area",
            dataIndex: "area",
            render: (v: number) => `${v.toFixed(1)} cm²`,
          },
        ]}
      />
    </Card>
  );
}
