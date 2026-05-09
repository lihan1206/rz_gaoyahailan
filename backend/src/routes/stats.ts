import express from "express";
import { z } from "zod";

import { authRequired } from "../middleware/auth.js";
import { prisma } from "../prisma.js";

export const statsRouter = express.Router();

statsRouter.get("/defects-by-type", authRequired, async (req, res, next) => {
  try {
    const q = z.object({ cableNo: z.string().optional() }).parse(req.query);

    const rows = await prisma.defect.groupBy({
      by: ["type"],
      _count: { type: true },
      where: q.cableNo
        ? {
            inspection: {
              cableNo: { contains: q.cableNo },
            },
          }
        : undefined,
      orderBy: { _count: { type: "desc" } },
      take: 50,
    });

    res.json({
      stats: rows.map((r) => ({ type: r.type, count: r._count.type })),
    });
  } catch (err) {
    next(err);
  }
});
