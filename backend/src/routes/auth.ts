import bcrypt from "bcryptjs";
import express from "express";
import jwt from "jsonwebtoken";
import { z } from "zod";

import { JWT_SECRET } from "../config.js";
import { prisma } from "../prisma.js";

export const authRouter = express.Router();

function signToken(user: { id: string; username: string; role: "ADMIN" | "ENGINEER" }) {
  return jwt.sign(user, JWT_SECRET, { expiresIn: "7d" });
}

authRouter.post("/login", async (req, res, next) => {
  try {
    const body = z
      .object({
        username: z.string().min(1, "请输入账号"),
        password: z.string().min(1, "请输入密码"),
      })
      .parse(req.body);

    const user = await prisma.user.findUnique({ where: { username: body.username } });
    if (!user) return res.status(401).json({ message: "账号或密码错误" });

    const ok = await bcrypt.compare(body.password, user.passwordHash);
    if (!ok) return res.status(401).json({ message: "账号或密码错误" });

    const token = signToken({ id: user.id, username: user.username, role: user.role });
    return res.json({ token, user: { id: user.id, username: user.username, role: user.role } });
  } catch (err) {
    next(err);
  }
});

