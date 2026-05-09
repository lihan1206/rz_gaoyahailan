import React, { useEffect, useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Button, Layout, Menu, Space, Typography } from "antd";
import { DatabaseOutlined, LogoutOutlined } from "@ant-design/icons";

import { api } from "../lib/api";
import { useAuthToken } from "../state/useAuthToken";

export function Shell() {
  const { clear } = useAuthToken();
  const nav = useNavigate();
  const loc = useLocation();
  const [me, setMe] = useState<{ username: string; role: string } | null>(null);

  useEffect(() => {
    api
      .get("/me")
      .then((r) => setMe(r.data.user))
      .catch(() => {
        clear();
        nav("/login", { replace: true });
      });
  }, [clear, nav]);

  return (
    <Layout style={{ minHeight: "100vh", background: "transparent" }}>
      <Layout.Header
        style={{
          position: "sticky",
          top: 0,
          zIndex: 20,
          background: "rgba(255,255,255,0.72)",
          backdropFilter: "blur(10px)",
          borderBottom: "1px solid rgba(229,231,235,0.8)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Space size={12} align="center">
          <Typography.Title level={4} style={{ margin: 0 }}>
            高压海缆3D轮廓缺陷测量与检测系统          </Typography.Title>
          <Typography.Text type="secondary">（真实数据读写 / 一键启动）</Typography.Text>
        </Space>
        <Space>
          {me && (
            <Typography.Text type="secondary">
              当前用户：{me.username}（{me.role === "ADMIN" ? "管理员" : "工程师"}）
            </Typography.Text>
          )}
          <Button
            icon={<LogoutOutlined />}
            onClick={() => {
              clear();
              nav("/login", { replace: true });
            }}
          >
            退出登录
          </Button>
        </Space>
      </Layout.Header>

      <Layout>
        <Layout.Sider width={220} style={{ background: "transparent", padding: 16 }}>
          <div
            style={{
              background: "rgba(255,255,255,0.85)",
              border: "1px solid rgba(229,231,235,0.8)",
              borderRadius: 14,
              padding: 8,
            }}
          >
            <Menu
              mode="inline"
              selectedKeys={[loc.pathname === "/" ? "/" : loc.pathname]}
              items={[
                {
                  key: "/",
                  icon: <DatabaseOutlined />,
                  label: <Link to="/">检测数据管理</Link>,
                },
              ]}
            />
          </div>
        </Layout.Sider>

        <Layout.Content style={{ padding: 16 }}>
          <Outlet />
        </Layout.Content>
      </Layout>
    </Layout>
  );
}

