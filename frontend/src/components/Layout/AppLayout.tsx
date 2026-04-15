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
        style={{ background: "#141414" }}
      >
        <div style={{ padding: "16px 12px", borderBottom: "1px solid #303030" }}>
          <Space align="center">
            <ScissorOutlined style={{ color: "#1677ff", fontSize: 22 }} />
            {!collapsed && (
              <div>
                <Title level={5} style={{ color: "#fff", margin: 0, lineHeight: 1.2 }}>
                  {t("app.title")}
                </Title>
                <Text style={{ color: "#888", fontSize: 11 }}>{t("app.subtitle")}</Text>
              </div>
            )}
          </Space>
        </div>

        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[selectedKey]}
          style={{ background: "#141414", marginTop: 8 }}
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
            background: "#1f1f1f",
            padding: "0 24px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderBottom: "1px solid #303030",
          }}
        >
          <div />
          <Space size={12}>
            {/* Unit system selector */}
            <Space size={6}>
              <ColumnWidthOutlined style={{ color: "#888" }} />
              <Select
                value={unitSystem}
                onChange={(v: UnitSystem) => setUnitSystem(v)}
                size="small"
                style={{ width: 160 }}
                options={[
                  { value: "metric",   label: t("units.metric") },
                  { value: "imperial", label: t("units.imperial") },
                ]}
                popupMatchSelectWidth={false}
              />
            </Space>

            {/* Language toggle */}
            <Tooltip title={i18n.language === "en" ? "切换中文" : "Switch to English"}>
              <Button
                icon={<GlobalOutlined />}
                onClick={toggleLang}
                type="text"
                style={{ color: "#fff" }}
              >
                {t("app.lang")}
              </Button>
            </Tooltip>
          </Space>
        </Header>

        <Content style={{ margin: 0, background: "#0a0a0a", minHeight: "calc(100vh - 64px)" }}>
          {children}
        </Content>

        {/* Footer */}
        <div
          style={{
            background:    "#141414",
            borderTop:     "1px solid #1f1f1f",
            padding:       "10px 24px",
            textAlign:     "center",
          }}
        >
          <Text style={{ color: "#444", fontSize: 12 }}>
            {t("app.createdBy")}
          </Text>
        </div>
      </Layout>
    </Layout>
  );
}
