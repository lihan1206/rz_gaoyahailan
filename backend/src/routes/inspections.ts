import fs from "node:fs";
import path from "node:path";

import express from "express";
import multer from "multer";
import { z } from "zod";

import { UPLOAD_DIR } from "../config.js";
import { adminOnly, authRequired } from "../middleware/auth.js";
import { prisma } from "../prisma.js";
import type { AuthedUser } from "../types.js";
import { median, parsePlyAsciiVertices } from "../utils/ply.js";

export const inspectionsRouter = express.Router();

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
    filename: (_req, file, cb) => {
      const safe = file.originalname.replace(/[^\w.\u4e00-\u9fa5-]+/g, "_");
      cb(null, `${Date.now()}_${safe}`);
    },
  }),
  limits: { fileSize: 50 * 1024 * 1024 },
});

inspectionsRouter.post("/", authRequired, upload.single("file"), async (req, res, next) => {
  try {
    const user = (req as any).user as AuthedUser;
    if (!req.file) return res.status(400).json({ message: "请上传文件" });

    const body = z
      .object({
        cableNo: z.string().min(1, "请输入电缆编号"),
        location: z.string().optional(),
      })
      .parse(req.body);

    const fileType = path.extname(req.file.originalname).toLowerCase().replace(".", "");
    if (!["ply", "stl"].includes(fileType)) {
      return res.status(400).json({ message: "仅支持上传 PLY 或 STL 格式" });
    }

    const created = await prisma.inspection.create({
      data: {
        cableNo: body.cableNo,
        location: body.location ?? null,
        fileNameOriginal: req.file.originalname,
        fileType,
        filePath: req.file.filename,
        uploadedById: user.id,
      },
    });

    res.json({ inspection: created });
  } catch (err) {
    next(err);
  }
});

inspectionsRouter.get("/", authRequired, async (req, res, next) => {
  try {
    const q = z.object({ cableNo: z.string().optional() }).parse(req.query);
    const list = await prisma.inspection.findMany({
      where: q.cableNo ? { cableNo: { contains: q.cableNo } } : undefined,
      orderBy: { uploadedAt: "desc" },
      include: { uploadedBy: true, _count: { select: { defects: true } } },
      take: 200,
    });
    res.json({
      inspections: list.map((i) => ({
        ...i,
        uploadedBy: { id: i.uploadedBy.id, username: i.uploadedBy.username, role: i.uploadedBy.role },
        defectCount: i._count.defects,
      })),
    });
  } catch (err) {
    next(err);
  }
});

inspectionsRouter.get("/:id", authRequired, async (req, res, next) => {
  try {
    const { id } = z.object({ id: z.string().min(1) }).parse(req.params);
    const inspection = await prisma.inspection.findUnique({
      where: { id },
      include: { uploadedBy: true, defects: { orderBy: { createdAt: "desc" } } },
    });
    if (!inspection) return res.status(404).json({ message: "记录不存在" });
    res.json({ inspection });
  } catch (err) {
    next(err);
  }
});

inspectionsRouter.delete("/:id", authRequired, adminOnly, async (req, res, next) => {
  try {
    const { id } = z.object({ id: z.string().min(1) }).parse(req.params);
    const inspection = await prisma.inspection.findUnique({ where: { id } });
    if (!inspection) return res.status(404).json({ message: "记录不存在" });

    const abs = path.join(UPLOAD_DIR, inspection.filePath);
    await prisma.inspection.delete({ where: { id } });
    fs.promises.unlink(abs).catch(() => undefined);

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

inspectionsRouter.post("/:id/detect", authRequired, async (req, res, next) => {
  try {
    const user = (req as any).user as AuthedUser;
    const { id } = z.object({ id: z.string().min(1) }).parse(req.params);
    const inspection = await prisma.inspection.findUnique({ where: { id } });
    if (!inspection) return res.status(404).json({ message: "记录不存在" });
    if (inspection.fileType !== "ply") {
      return res.status(400).json({ message: "当前仅支持对 PLY 点云进行自动检测" });
    }

    const abs = path.join(UPLOAD_DIR, inspection.filePath);
    const content = await fs.promises.readFile(abs, "utf-8");
    const vertices = parsePlyAsciiVertices(content);
    if (vertices.length < 10) return res.status(400).json({ message: "点云数据过少，无法检测" });

    const radii = vertices.map((v) => Math.hypot(v.x, v.y));
    const rMed = median(radii);
    const deviations = radii.map((r) => Math.abs(r - rMed));
    const mad = median(deviations) || 1e-6;
    const threshold = Math.max(0.05, 4 * mad);

    const candidates = vertices
      .map((v, idx) => ({ v, r: radii[idx], d: Math.abs(radii[idx] - rMed) }))
      .filter((x) => x.d > threshold)
      .sort((a, b) => b.d - a.d)
      .slice(0, 20);

    const created = await prisma.$transaction(async (tx) => {
      await tx.defect.deleteMany({ where: { inspectionId: id, source: "AUTO" } });
      const defects = await Promise.all(
        candidates.map((c) =>
          tx.defect.create({
            data: {
              inspectionId: id,
              type: c.r > rMed ? "凸起/异物附着" : "凹陷/磨损",
              severity: c.d > threshold * 2 ? "HIGH" : "MEDIUM",
              source: "AUTO",
              x: c.v.x,
              y: c.v.y,
              z: c.v.z,
              note: `自动检测：半径偏差 ${c.d.toFixed(3)}`,
              createdById: user.id,
            },
          })
        )
      );
      await tx.inspection.update({ where: { id }, data: { status: "DETECTED" } });
      return defects;
    });

    res.json({ createdCount: created.length });
  } catch (err) {
    next(err);
  }
});

