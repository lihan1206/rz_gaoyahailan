import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Button,
  Card,
  Divider,
  Form,
  Input,
  Modal,
  Skeleton,
  Space,
  Table as AntTable,
  Table,
  Tag,
  Typography,
  Upload,
  message,
} from "antd";
import type { UploadProps } from "antd";
import { DeleteOutlined, EyeOutlined, FileAddOutlined, PlayCircleOutlined } from "@ant-design/icons";
import dayjs from "dayjs";

import { api } from "../lib/api";

type InspectionRow = {
  id: string;
  cableNo: string;
  location?: string | null;
  fileNameOriginal: string;
  fileType: string;
  status: "NEW" | "DETECTED";
  uploadedAt: string;
  uploadedBy: { username: string; role: string };
  defectCount: number;
};

type DefectTypeStat = { type: string; count: number };

export function InspectionsPage() {
  const nav = useNavigate();
  const queryEffectSkipFirst = useRef(true);
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<InspectionRow[]>([]);
  const [statsLoading, setStatsLoading] = useState(true);
  const [stats, setStats] = useState<DefectTypeStat[]>([]);
  const [query, setQuery] = useState("");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadForm] = Form.useForm();

  const filtered = useMemo(() => {
    const q = query.trim();
    if (!q) return rows;
    return rows.filter((r) => r.cableNo.includes(q));
  }, [query, rows]);

  async function refresh() {
    setLoading(true);
    setStatsLoading(true);
    try {
      const params = query ? { cableNo: query } : undefined;
      const [r, s] = await Promise.all([
        api.get("/inspections", { params }),
        api.get("/stats/defects-by-type", { params }),
      ]);
      setRows(r.data.inspections);
      setStats(s.data.stats);
    } finally {
      setLoading(false);
      setStatsLoading(false);
    }
  }

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (queryEffectSkipFirst.current) {
      queryEffectSkipFirst.current = false;
      return;
    }
    const t = window.setTimeout(() => refresh(), 400);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const uploadProps: UploadProps = {
    maxCount: 1,
    beforeUpload: () => false,
  };

  return (
    <Card
      style={{
        borderRadius: 16,
        border: "1px solid rgba(229,231,235,0.8)",
        background: "rgba(255,255,255,0.85)",
        backdropFilter: "blur(10px)",
      }}
    >
      <Space style={{ width: "100%", justifyContent: "space-between" }} align="start">
        <div>
          <Typography.Title level={4} style={{ marginTop: 0 }}>
            检测数据管理
          </Typography.Title>
          <Typography.Text type="secondary">支持上传 PLY/STL 文件，自动检测（PLY）与缺陷标注。</Typography.Text>
        </div>
        <Space>
          <Input
            placeholder="按电缆编号筛选"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{ width: 220 }}
            allowClear
          />
          <Button
            onClick={async () => {
              await refresh();
              message.success("已刷新");
            }}
          >
            刷新
          </Button>
          <Button icon={<FileAddOutlined />} type="primary" onClick={() => setUploadOpen(true)}>
            上传检测数据
          </Button>
        </Space>
      </Space>

      <Divider style={{ margin: "14px 0" }} />
      <Typography.Title level={5} style={{ margin: 0 }}>
        缺陷类型统计
      </Typography.Title>
      <Typography.Text type="secondary">
        统计范围：当前筛选条件下的全部缺陷（自动 + 手动）。
      </Typography.Text>
      <div style={{ marginTop: 12 }}>
        {statsLoading ? (
          <Skeleton active />
        ) : stats.length === 0 ? (
          <div style={{ padding: 12, color: "#6b7280" }}>暂无缺陷数据</div>
        ) : (
          <AntTable
            rowKey="type"
            size="small"
            dataSource={stats}
            pagination={{ pageSize: 6 }}
            columns={[
              { title: "类型", dataIndex: "type" },
              { title: "数量", dataIndex: "count", width: 120, render: (v) => <Tag color="blue">{v}</Tag> },
            ]}
          />
        )}
      </div>

      <div style={{ marginTop: 16 }}>
        {loading ? (
          <Skeleton active />
        ) : (
          <Table
            rowKey="id"
            dataSource={filtered}
            pagination={{ pageSize: 10 }}
            columns={[
              { title: "电缆编号", dataIndex: "cableNo" },
              {
                title: "位置",
                dataIndex: "location",
                render: (v) => v || <span style={{ color: "#9ca3af" }}>未填写</span>,
              },
              { title: "文件", dataIndex: "fileNameOriginal" },
              {
                title: "状态",
                dataIndex: "status",
                render: (v: InspectionRow["status"]) =>
                  v === "DETECTED" ? <Tag color="green">已检测</Tag> : <Tag>未检测</Tag>,
              },
              {
                title: "缺陷数",
                dataIndex: "defectCount",
                render: (v) => (v > 0 ? <Tag color="blue">{v}</Tag> : <Tag>0</Tag>),
              },
              {
                title: "上传信息",
                render: (_: any, r: InspectionRow) => (
                  <div style={{ fontSize: 12, color: "#6b7280" }}>
                    <div>{dayjs(r.uploadedAt).format("YYYY-MM-DD HH:mm")}</div>
                    <div>
                      {r.uploadedBy.username}（{r.uploadedBy.role === "ADMIN" ? "管理员" : "工程师"}）
                    </div>
                  </div>
                ),
              },
              {
                title: "操作",
                width: 240,
                render: (_: any, r: InspectionRow) => (
                  <Space>
                    <Button icon={<EyeOutlined />} onClick={() => nav(`/inspections/${r.id}`)}>
                      查看
                    </Button>
                    <Button
                      icon={<PlayCircleOutlined />}
                      disabled={r.fileType !== "ply"}
                      onClick={async () => {
                        await api.post(`/inspections/${r.id}/detect`);
                        message.success("自动检测完成");
                        await refresh();
                      }}
                    >
                      自动检测
                    </Button>
                    <Button
                      danger
                      icon={<DeleteOutlined />}
                      onClick={() => {
                        Modal.confirm({
                          title: "确认删除该检测记录？",
                          content: (
                            <div>
                              <div>删除后将同时移除文件与缺陷记录，此操作不可恢复。</div>
                              <div style={{ marginTop: 8, color: "#6b7280" }}>
                                电缆编号：{r.cableNo}；文件：{r.fileNameOriginal}
                              </div>
                            </div>
                          ),
                          okText: "删除",
                          cancelText: "取消",
                          okButtonProps: { danger: true },
                          onOk: async () => {
                            await api.delete(`/inspections/${r.id}`);
                            message.success("已删除");
                            await refresh();
                          },
                        });
                      }}
                    >
                      删除
                    </Button>
                  </Space>
                ),
              },
            ]}
          />
        )}
      </div>

      <Modal
        title="上传检测数据"
        open={uploadOpen}
        onCancel={() => setUploadOpen(false)}
        okText="开始上传"
        cancelText="取消"
        confirmLoading={uploading}
        onOk={async () => {
          const values = await uploadForm.validateFields();
          const file = values.file?.fileList?.[0]?.originFileObj as File | undefined;
          if (!file) {
            message.error("请选择要上传的文件");
            return;
          }
          setUploading(true);
          try {
            const fd = new FormData();
            fd.append("cableNo", values.cableNo);
            if (values.location) fd.append("location", values.location);
            fd.append("file", file);
            await api.post("/inspections", fd, { headers: { "Content-Type": "multipart/form-data" } });
            message.success("上传成功");
            setUploadOpen(false);
            uploadForm.resetFields();
            await refresh();
          } finally {
            setUploading(false);
          }
        }}
      >
        <Form form={uploadForm} layout="vertical">
          <Form.Item label="电缆编号" name="cableNo" rules={[{ required: true, message: "请输入电缆编号" }]}>
            <Input placeholder="例如：HC-2026-0002" />
          </Form.Item>
          <Form.Item label="位置（可选）" name="location">
            <Input placeholder="例如：近岸段 B 区" />
          </Form.Item>
          <Form.Item
            label="3D 文件（PLY/STL）"
            name="file"
            rules={[{ required: true, message: "请选择文件" }]}
            extra="自动检测目前仅支持 PLY 点云；STL 可用于可视化与手动标注。"
          >
            <Upload.Dragger {...uploadProps}>
              <p style={{ margin: 0 }}>点击或拖拽文件到此处上传</p>
              <p style={{ margin: 0, color: "#6b7280", fontSize: 12 }}>单文件最大 50MB</p>
            </Upload.Dragger>
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
