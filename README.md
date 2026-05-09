# 高压海缆3D轮廓缺陷测量与检测系统

本项目为一个可一键启动的全栈系统：支持 3D 数据上传（PLY/STL）、3D 可视化、缺陷自动检测（PLY）、缺陷手动标注、历史记录查询与简要报告导出。

## 一键启动（Docker）

1. 确保已安装并启动 Docker Desktop
2. 在项目根目录执行：

```bash
docker compose up --build
```

## 服务地址

- 前端：<http://localhost:3000>
- 后端健康检查：<http://localhost:8000/health>

## 测试账号

- 管理员：admin / 123456
- 工程师：engineer / 123456

## 说明

- 本项目不使用 Mock 接口，所有核心数据来自 PostgreSQL 的真实读写。
- 系统启动时会自动执行数据库迁移并写入演示数据（含示例 PLY 文件与缺陷记录）。

