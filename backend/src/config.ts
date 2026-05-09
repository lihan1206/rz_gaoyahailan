import path from "node:path";

export const PORT = Number(process.env.PORT ?? 8000);
export const JWT_SECRET = process.env.JWT_SECRET ?? "dev-secret";
export const UPLOAD_DIR = process.env.UPLOAD_DIR ?? path.join(process.cwd(), "uploads");
export const LOG_LEVEL = process.env.LOG_LEVEL ?? "info";

