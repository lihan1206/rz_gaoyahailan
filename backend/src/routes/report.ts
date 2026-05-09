import express from "express";
import { z } from "zod";

import { authRequired } from "../middleware/auth.js";
import { prisma } from "../prisma.js";

export const reportRouter = express.Router();

reportRouter.get("/inspections/:id/report", authRequired, async (req, res, next) => {
  try {
    const { id } = z.object({ id: z.string().min(1) }).parse(req.params);
    const inspection = await prisma.inspection.findUnique({
      where: { id },
      include: { uploadedBy: true, defects: { orderBy: { createdAt: "desc" } } },
    });
    if (!inspection) return res.status(404).send("记录不存在");

    const defectsRows = inspection.defects
      .map(
        (d) =>
          `<tr><td>${d.type}</td><td>${d.severity}</td><td>${d.source}</td><td>(${d.x.toFixed(
            3
          )}, ${d.y.toFixed(3)}, ${d.z.toFixed(3)})</td><td>${d.note ?? ""}</td></tr>`
      )
      .join("");

    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.send(`<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>检测报告</title>
  <style>
    body{font-family: -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif; padding:24px; color:#111827;}
    .card{border:1px solid #e5e7eb; border-radius:12px; padding:16px; margin-bottom:16px;}
    h1{font-size:20px; margin:0 0 12px 0;}
    table{width:100%; border-collapse:collapse;}
    th,td{border-bottom:1px solid #e5e7eb; padding:10px; text-align:left; font-size:13px;}
    th{background:#f9fafb;}
  </style>
</head>
<body>
  <h1>高压海缆 3D 缺陷检测报告（简要）</h1>
  <div class="card">
    <div>电缆编号：${inspection.cableNo}</div>
    <div>位置：${inspection.location ?? "未填写"}</div>
    <div>上传时间：${inspection.uploadedAt.toISOString()}</div>
    <div>上传人：${inspection.uploadedBy.username}</div>
    <div>文件：${inspection.fileNameOriginal}（${inspection.fileType.toUpperCase()}）</div>
    <div>缺陷数量：${inspection.defects.length}</div>
  </div>
  <div class="card">
    <div style="font-weight:600; margin-bottom:8px;">缺陷列表</div>
    <table>
      <thead><tr><th>类型</th><th>等级</th><th>来源</th><th>坐标</th><th>备注</th></tr></thead>
      <tbody>${defectsRows || "<tr><td colspan='5'>暂无缺陷</td></tr>"}</tbody>
    </table>
  </div>
</body>
</html>`);
  } catch (err) {
    next(err);
  }
});

