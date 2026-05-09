import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import bcrypt from "bcryptjs";

import { UPLOAD_DIR } from "./config.js";
import { prisma } from "./prisma.js";

export async function seedIfNeeded() {
  const passwordHash = await bcrypt.hash("123456", 10);

  const admin = await prisma.user.upsert({
    where: { username: "admin" },
    update: {},
    create: { username: "admin", passwordHash, role: "ADMIN" },
  });

  await prisma.user.upsert({
    where: { username: "engineer" },
    update: {},
    create: { username: "engineer", passwordHash, role: "ENGINEER" },
  });

  const existing = await prisma.inspection.findFirst();
  if (existing) return;

  fs.mkdirSync(UPLOAD_DIR, { recursive: true });

  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);
  const samplePath = path.join(__dirname, "..", "prisma", "sample-data", "sample.ply");
  const sampleName = `seed_${Date.now()}_sample.ply`;
  const dest = path.join(UPLOAD_DIR, sampleName);
  await fs.promises.copyFile(samplePath, dest);

  const inspection = await prisma.inspection.create({
    data: {
      cableNo: "HC-2026-0001",
      location: "近岸段 A 区",
      fileNameOriginal: "示例点云.ply",
      fileType: "ply",
      filePath: sampleName,
      uploadedById: admin.id,
      status: "DETECTED",
    },
  });

  await prisma.defect.createMany({
    data: [
      {
        inspectionId: inspection.id,
        type: "凸起/异物附着",
        severity: "MEDIUM",
        source: "AUTO",
        x: 1.22,
        y: 0,
        z: 0.5,
        note: "演示数据：自动识别",
        createdById: admin.id,
      },
      {
        inspectionId: inspection.id,
        type: "凹陷/磨损",
        severity: "MEDIUM",
        source: "AUTO",
        x: 0.8,
        y: 0,
        z: 0.6,
        note: "演示数据：自动识别",
        createdById: admin.id,
      }
    ],
  });
}

