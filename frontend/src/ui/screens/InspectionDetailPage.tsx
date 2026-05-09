import React, { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import {
  Button,
  Card,
  Divider,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Skeleton,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from "antd";
import { FileTextOutlined, PlusOutlined } from "@ant-design/icons";

import { api } from "../lib/api";
import { ThreeViewer } from "../viewer/ThreeViewer";

type Defect = {
  id: string;
  type: string;
  severity: "LOW" | "MEDIUM" | "HIGH";
  source: "AUTO" | "MANUAL";
  x: number;
  y: number;
  z: number;
  note?: string | null;
  createdAt: string;
};

export function InspectionDetailPage() {
  const { id } = useParams();
  const [loading, setLoading] = useState(true);
  const [inspection, setInspection] = useState<any>(null);
  const [defects, setDefects] = useState<Defect[]>([]);
  const [addOpen, setAddOpen] = useState(false);
  const [addForm] = Form.useForm();
  const [pickedPoint, setPickedPoint] = useState<{ x: number; y: number; z: number } | null>(null);

  async function refresh() {
    if (!id) return;
    setLoading(true);
    try {
      const r = await api.get(`/inspections/${id}`);
      setInspection(r.data.inspection);
      setDefects(r.data.inspection.defects || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const fileUrl = useMemo(() => (id ? `/files/${id}` : ""), [id]);

  return (
    <div style={{ display: "grid", gridTemplateColumns: "1.6fr 1fr", gap: 16 }}>
      <Card
        style={{
          borderRadius: 16,
          border: "1px solid rgba(229,231,235,0.8)",
          background: "rgba(255,255,255,0.85)",
          backdropFilter: "blur(10px)",
          overflow: "hidden",
        }}
        bodyStyle={{ padding: 0 }}
      >
        <div style={{ padding: 16, display: "flex", justifyContent: "space-between", gap: 12 }}>
          <div>
            <Typography.Title level={4} style={{ marginTop: 0 }}>
              3D 可视化与标注
            </Typography.Title>
            <Typography.Text type="secondary">在模型上点击可拾取坐标，用于快速新增缺陷标注。</Typography.Text>
          </div>
          <Space>
            <Button
              icon={<FileTextOutlined />}
              onClick={() => {
                if (!id) return;
                window.open(`/api/inspections/${id}/report`, "_blank");
              }}
            >
              打开报告
            </Button>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => {
                addForm.resetFields();
                if (pickedPoint) addForm.setFieldsValue(pickedPoint);
                setAddOpen(true);
              }}
            >
              新增缺陷
            </Button>
          </Space>
        </div>

        <div style={{ height: 560, borderTop: "1px solid rgba(229,231,235,0.8)" }}>
          {loading ? (
            <div style={{ padding: 16 }}>
              <Skeleton active />
            </div>
          ) : (
            <ThreeViewer
              fileUrl={fileUrl}
              fileType={inspection?.fileType}
              onPickPoint={(p) => {
                setPickedPoint(p);
                message.success(`已拾取坐标：(${p.x.toFixed(3)}, ${p.y.toFixed(3)}, ${p.z.toFixed(3)})`);
              }}
            />
          )}
        </div>
      </Card>

      <Card
        style={{
          borderRadius: 16,
          border: "1px solid rgba(229,231,235,0.8)",
          background: "rgba(255,255,255,0.85)",
          backdropFilter: "blur(10px)",
        }}
      >
        <Typography.Title level={4} style={{ marginTop: 0 }}>
          记录详情
        </Typography.Title>
        {loading ? (
          <Skeleton active />
        ) : (
          <>
            <div style={{ display: "grid", gap: 6, fontSize: 13 }}>
              <div>
                <span style={{ color: "#6b7280" }}>电缆编号：</span>
                {inspection.cableNo}
              </div>
              <div>
                <span style={{ color: "#6b7280" }}>位置：</span>
                {inspection.location || "未填写"}
              </div>
              <div>
                <span style={{ color: "#6b7280" }}>文件：</span>
                {inspection.fileNameOriginal}
              </div>
              <div>
                <span style={{ color: "#6b7280" }}>状态：</span>
                {inspection.status === "DETECTED" ? <Tag color="green">已检测</Tag> : <Tag>未检测</Tag>}
              </div>
            </div>

            <Divider style={{ margin: "14px 0" }} />
            <Typography.Title level={5} style={{ marginTop: 0 }}>
              缺陷列表
            </Typography.Title>
            <Table
              rowKey="id"
              size="small"
              dataSource={defects}
              pagination={{ pageSize: 6 }}
              columns={[
                { title: "类型", dataIndex: "type" },
                {
                  title: "等级",
                  dataIndex: "severity",
                  render: (v: Defect["severity"]) =>
                    v === "HIGH" ? (
                      <Tag color="red">重</Tag>
                    ) : v === "MEDIUM" ? (
                      <Tag color="orange">中</Tag>
                    ) : (
                      <Tag>轻</Tag>
                    ),
                },
                {
                  title: "来源",
                  dataIndex: "source",
                  render: (v: Defect["source"]) => (v === "AUTO" ? <Tag color="blue">自动</Tag> : <Tag>手动</Tag>),
                },
                {
                  title: "坐标",
                  render: (_: any, r: Defect) => (
                    <span
                      style={{
                        fontFamily:
                          "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
                      }}
                    >
                      ({r.x.toFixed(2)}, {r.y.toFixed(2)}, {r.z.toFixed(2)})
                    </span>
                  ),
                },
                {
                  title: "操作",
                  render: (_: any, r: Defect) => (
                    <Button
                      danger
                      size="small"
                      onClick={() => {
                        Modal.confirm({
                          title: "确认删除该缺陷标注？",
                          content: "删除后不可恢复，请确认。",
                          okText: "删除",
                          cancelText: "取消",
                          okButtonProps: { danger: true },
                          onOk: async () => {
                            await api.delete(`/defects/${r.id}`);
                            message.success("已删除");
                            await refresh();
                          },
                        });
                      }}
                    >
                      删除
                    </Button>
                  ),
                },
              ]}
            />
          </>
        )}
      </Card>

      <Modal
        title="新增缺陷标注"
        open={addOpen}
        onCancel={() => setAddOpen(false)}
        okText="保存"
        cancelText="取消"
        onOk={async () => {
          const values = await addForm.validateFields();
          if (!id) return;
          await api.post(`/inspections/${id}/defects`, values);
          message.success("已保存");
          setAddOpen(false);
          await refresh();
        }}
      >
        <Form form={addForm} layout="vertical" initialValues={{ severity: "MEDIUM" }}>
          <Form.Item label="缺陷类型" name="type" rules={[{ required: true, message: "请输入缺陷类型" }]}>
            <Input placeholder="例如：凹陷、划痕、破损、异物附着" />
          </Form.Item>
          <Form.Item label="严重等级" name="severity" rules={[{ required: true, message: "请选择严重等级" }]}>
            <Select
              options={[
                { value: "LOW", label: "轻" },
                { value: "MEDIUM", label: "中" },
                { value: "HIGH", label: "重" },
              ]}
            />
          </Form.Item>
          <Form.Item label="X 坐标" name="x" rules={[{ required: true, message: "请输入 X 坐标" }]}>
            <InputNumber style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item label="Y 坐标" name="y" rules={[{ required: true, message: "请输入 Y 坐标" }]}>
            <InputNumber style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item label="Z 坐标" name="z" rules={[{ required: true, message: "请输入 Z 坐标" }]}>
            <InputNumber style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item label="备注（可选）" name="note">
            <Input.TextArea rows={3} placeholder="可填写观察说明或处理建议" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
