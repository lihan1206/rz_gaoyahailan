import fs from "node:fs";
import path from "node:path";

import express from "express";
import { z } from "zod";

import { UPLOAD_DIR } from "../config.js";
import { authRequired } from "../middleware/auth.js";
import { prisma } from "../prisma.js";

export const filesRouter = express.Router();

filesRouter.get("/:inspectionId", authRequired, async (req, res, next) => {
  try {
    const { inspectionId } = z.object({ inspectionId: z.string().min(1) }).parse(req.params);
    const inspection = await prisma.inspection.findUnique({ where: { id: inspectionId } });
    if (!inspection) return res.status(404).json({ message: "文件不存在" });

    const abs = path.join(UPLOAD_DIR, inspection.filePath);
    if (!fs.existsSync(abs)) return res.status(404).json({ message: "文件不存在" });

    res.setHeader("Content-Type", inspection.fileType === "stl" ? "model/stl" : "application/octet-stream");
    res.setHeader("Content-Disposition", `inline; filename="${encodeURIComponent(inspection.fileNameOriginal)}"`);
    fs.createReadStream(abs).pipe(res);
  } catch (err) {
    next(err);
  }
});

