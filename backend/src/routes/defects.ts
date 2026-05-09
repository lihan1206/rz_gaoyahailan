import express from "express";
import { z } from "zod";

import { authRequired } from "../middleware/auth.js";
import { prisma } from "../prisma.js";
import type { AuthedUser } from "../types.js";

export const defectsRouter = express.Router();

defectsRouter.get("/inspections/:id/defects", authRequired, async (req, res, next) => {
  try {
    const { id } = z.object({ id: z.string().min(1) }).parse(req.params);
    const defects = await prisma.defect.findMany({ where: { inspectionId: id }, orderBy: { createdAt: "desc" } });
    res.json({ defects });
  } catch (err) {
    next(err);
  }
});

defectsRouter.post("/inspections/:id/defects", authRequired, async (req, res, next) => {
  try {
    const user = (req as any).user as AuthedUser;
    const { id } = z.object({ id: z.string().min(1) }).parse(req.params);

    const body = z
      .object({
        type: z.string().min(1, "请输入缺陷类型"),
        severity: z.enum(["LOW", "MEDIUM", "HIGH"]).default("MEDIUM"),
        x: z.number(),
        y: z.number(),
        z: z.number(),
        note: z.string().optional(),
      })
      .parse(req.body);

    const inspection = await prisma.inspection.findUnique({ where: { id } });
    if (!inspection) return res.status(404).json({ message: "记录不存在" });

    const defect = await prisma.defect.create({
      data: {
        inspectionId: id,
        type: body.type,
        severity: body.severity,
        source: "MANUAL",
        x: body.x,
        y: body.y,
        z: body.z,
        note: body.note ?? null,
        createdById: user.id,
      },
    });

    res.json({ defect });
  } catch (err) {
    next(err);
  }
});

defectsRouter.delete("/defects/:id", authRequired, async (req, res, next) => {
  try {
    const user = (req as any).user as AuthedUser;
    const { id } = z.object({ id: z.string().min(1) }).parse(req.params);
    const defect = await prisma.defect.findUnique({ where: { id } });
    if (!defect) return res.status(404).json({ message: "缺陷不存在" });

    if (user.role !== "ADMIN" && defect.createdById !== user.id) {
      return res.status(403).json({ message: "没有权限删除该缺陷" });
    }

    await prisma.defect.delete({ where: { id } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

