import type express from "express";
import jwt from "jsonwebtoken";

import { JWT_SECRET } from "../config.js";
import type { AuthedUser } from "../types.js";

export function authRequired(req: express.Request, res: express.Response, next: express.NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    return res.status(401).json({ message: "未登录或登录已过期" });
  }
  const token = header.slice("Bearer ".length);
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as AuthedUser;
    (req as any).user = decoded;
    next();
  } catch {
    return res.status(401).json({ message: "未登录或登录已过期" });
  }
}

export function adminOnly(req: express.Request, res: express.Response, next: express.NextFunction) {
  const user = (req as any).user as AuthedUser | undefined;
  if (!user) return res.status(401).json({ message: "未登录或登录已过期" });
  if (user.role !== "ADMIN") return res.status(403).json({ message: "没有权限执行此操作" });
  next();
}

