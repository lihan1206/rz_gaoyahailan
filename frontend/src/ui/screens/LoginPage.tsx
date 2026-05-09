import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button, Card, Form, Input, Typography } from "antd";

import { api } from "../lib/api";
import { useAuthToken } from "../state/useAuthToken";

export function LoginPage() {
  const nav = useNavigate();
  const { save } = useAuthToken();
  const [loading, setLoading] = useState(false);

  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 16 }}>
      <Card
        style={{
          width: 420,
          borderRadius: 16,
          border: "1px solid rgba(229,231,235,0.8)",
          background: "rgba(255,255,255,0.85)",
          backdropFilter: "blur(10px)",
        }}
      >
        <Typography.Title level={3} style={{ marginTop: 0 }}>
          登录系统
        </Typography.Title>
        <Typography.Paragraph type="secondary" style={{ marginTop: -8 }}>
          请输入账号密码进入高压海缆 3D 缺陷检测系统。
        </Typography.Paragraph>

        <Form
          layout="vertical"
          onFinish={async (values) => {
            setLoading(true);
            try {
              const r = await api.post("/auth/login", values);
              save(r.data.token);
              nav("/", { replace: true });
            } finally {
              setLoading(false);
            }
          }}
        >
          <Form.Item label="账号" name="username" rules={[{ required: true, message: "请输入账号" }]}>
            <Input placeholder="例如：admin" autoFocus />
          </Form.Item>
          <Form.Item label="密码" name="password" rules={[{ required: true, message: "请输入密码" }]}>
            <Input.Password placeholder="例如：123456" />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={loading} block>
            登录
          </Button>
        </Form>

        <div style={{ marginTop: 16, fontSize: 12, color: "#6b7280" }}>
          演示账号：管理员 admin / 123456；工程师 engineer / 123456
        </div>
      </Card>
    </div>
  );
}

