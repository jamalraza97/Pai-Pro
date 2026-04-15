import { useState } from "react";
import { Layout, Menu, Button, Typography, Space, Tooltip, Select } from "antd";
import {
  ProjectOutlined,
  GlobalOutlined,
  ScissorOutlined,
  ColumnWidthOutlined,
} from "@ant-design/icons";
import { useNavigate, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import i18n from "../../i18n";
import { useStore } from "../../store";
import type { UnitSystem } from "../../utils/units";

const { Header, Sider, Content } = Layout;
const { Title, Text } = Typography;

interface AppLayoutProps {
  children: React.ReactNode;
}

export default function AppLayout({ children }: AppLayoutProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const { unitSystem, setUnitSystem } = useStore();

  const toggleLang = () => {
    const next = i18n.language === "en" ? "zh" : "en";
    i18n.changeLanguage(next);
    localStorage.setItem("sm_lang", next);
  };

  const selectedKey = location.pathname === "/" ? "projects" : location.pathname.split("/")[1];

  return (
    <Layout style={{ minHeight: "100vh" }}>
      <Sider
        collapsible
        collapsed={collapsed}
        onCollapse={setCollapsed}
        theme="dark"
        width={220}
        style={{
          background: "linear-gradient(180deg, #0c1220 0%, #111827 50%, #141414 100%)",
          borderRight: "1px solid #1e2d47",
        }}
      >
        {/* Logo area */}
        <div
          style={{
            padding: collapsed ? "16px 12px" : "16px 16px",
            borderBottom: "1px solid #1e2d47",
            background: "rgba(22, 119, 255, 0.06)",
          }}
        >
          <Space align="center">
            <div
              style={{
                width: 36, height: 36,
                background: "linear-gradient(135deg, #1677ff, #7c3aed)",
                borderRadius: 9,
                display: "flex", alignItems: "center", justifyContent: "center",
                boxShadow: "0 4px 14px rgba(22,119,255,0.35)",
                flexShrink: 0,
              }}
            >
              <ScissorOutlined style={{ color: "#fff", fontSize: 18 }} />
            </div>
            {!collapsed && (
              <div style={{ overflow: "hidden" }}>
                <Title
                  level={5}
                  className="pb-gradient-text"
                  style={{ margin: 0, lineHeight: 1.25 }}
                >
                  {t("app.title")}
                </Title>
                <Text style={{ color: "#4a6080", fontSize: 10, display: "block" }}>
                  {t("app.subtitle")}
                </Text>
              </div>
            )}
          </Space>
        </div>

        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[selectedKey]}
          style={{ background: "transparent", marginTop: 8, border: "none" }}
          items={[
            {
              key: "projects",
              icon: <ProjectOutlined />,
              label: t("nav.projects"),
              onClick: () => navigate("/"),
            },
          ]}
        />
      </Sider>

      <Layout>
        <Header
          style={{
            background: "linear-gradient(90deg, #111827 0%, #0f172a 100%)",
            padding: "0 24px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderBottom: "1px solid #1e2d47",
            boxShadow: "0 2px 12px rgba(0,0,0,0.3)",
          }}
        >
          <div />
          <Space size={16}>
            <Space size={8}>
              <ColumnWidthOutlined style={{ color: "#4a6080" }} />
              <Select
                value={unitSystem}
                onChange={(v: UnitSystem) => setUnitSystem(v)}
                size="small"
                style={{ width: 170 }}
                options={[
                  { value: "metric",   label: t("units.metric") },
                  { value: "imperial", label: t("units.imperial") },
                ]}
                popupMatchSelectWidth={false}
              />
            </Space>

            <Tooltip title={i18n.language === "en" ? "切换中文" : "Switch to English"}>
              <Button
                icon={<GlobalOutlined />}
                onClick={toggleLang}
                type="text"
                style={{
                  color: "#a0aec0",
                  border: "1px solid #1e2d47",
                  borderRadius: 6,
                }}
              >
                {t("app.lang")}
              </Button>
            </Tooltip>
          </Space>
        </Header>

        <Content
          style={{
            margin: 0,
            background: "linear-gradient(180deg, #0a0d14 0%, #0a0a0a 100%)",
            minHeight: "calc(100vh - 64px)",
          }}
        >
          {children}
        </Content>

        <div
          style={{
            background:  "linear-gradient(90deg, #0c1220 0%, #141414 100%)",
            borderTop:   "1px solid #1e2d47",
            padding:     "10px 24px",
            textAlign:   "center",
          }}
        >
          <Text style={{ color: "#2a3a50", fontSize: 12 }}>
            {t("app.createdBy")}
          </Text>
        </div>
      </Layout>
    </Layout>
  );
}
