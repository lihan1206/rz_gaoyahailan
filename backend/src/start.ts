import { execFile } from "node:child_process";
import { promisify } from "node:util";

import express from "express";
import helmet from "helmet";
import pinoHttp from "pino-http";
import { z } from "zod";

import { PORT } from "./config.js";
import { logger } from "./logger.js";
import { authRequired } from "./middleware/auth.js";
import { authRouter } from "./routes/auth.js";
import { defectsRouter } from "./routes/defects.js";
import { filesRouter } from "./routes/files.js";
import { inspectionsRouter } from "./routes/inspections.js";
import { reportRouter } from "./routes/report.js";
import { statsRouter } from "./routes/stats.js";
import { seedIfNeeded } from "./seed.js";

const execFileAsync = promisify(execFile);

async function migrate() {
  await execFileAsync("npx", ["prisma", "migrate", "deploy"], { env: process.env });
}

async function main() {
  await migrate();
  await seedIfNeeded();

  const app = express();
  app.disable("x-powered-by");
  app.use(helmet());
  app.use(express.json({ limit: "2mb" }));
  app.use(pinoHttp({ logger }));

  app.get("/health", (_req, res) => res.json({ ok: true }));

  app.use("/api/auth", authRouter);
  app.get("/api/me", authRequired, (req, res) => {
    res.json({ user: (req as any).user });
  });
  app.use("/api/inspections", inspectionsRouter);
  app.use("/api/stats", statsRouter);
  app.use("/api", defectsRouter);
  app.use("/api", reportRouter);
  app.use("/files", filesRouter);

  app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const message = err?.issues?.[0]?.message || err?.message || "请求处理失败，请稍后再试";
    res.status(400).json({ message });
  });

  app.listen(PORT, () => {
    logger.info({ port: PORT }, "后端服务已启动");
  });
}

main().catch((err) => {
  logger.error({ err }, "启动失败");
  process.exit(1);
});
