import { Router } from "express";
import crypto from "node:crypto";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import {
  clearAuthCookie,
  hashPassword,
  publicUser,
  setAuthCookie,
  signToken,
  verifyPassword,
} from "../lib/auth.js";
import { HttpError } from "../lib/httpError.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

const registerSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(8).max(100),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

router.post("/register", async (req, res) => {
  const body = registerSchema.parse(req.body);
  const exists = await prisma.user.findUnique({ where: { email: body.email.toLowerCase() } });
  if (exists) throw new HttpError(409, "An account with this email already exists");
  const user = await prisma.user.create({
    data: {
      name: body.name,
      email: body.email.toLowerCase(),
      passwordHash: await hashPassword(body.password),
      role: "STUDENT",
    },
  });
  const token = signToken({ sub: user.id, role: user.role, email: user.email });
  setAuthCookie(res, token);
  res.status(201).json({ user: publicUser(user), token });
});

router.post("/login", async (req, res) => {
  const body = loginSchema.parse(req.body);
  const user = await prisma.user.findUnique({ where: { email: body.email.toLowerCase() } });
  if (!user || !(await verifyPassword(body.password, user.passwordHash))) {
    throw new HttpError(401, "Invalid email or password");
  }
  const token = signToken({ sub: user.id, role: user.role, email: user.email });
  setAuthCookie(res, token);
  res.json({ user: publicUser(user), token });
});

router.post("/logout", (_req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

router.get("/me", requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user!) });
});

router.patch("/profile", requireAuth, async (req, res) => {
  const body = z
    .object({
      name: z.string().min(2).max(80).optional(),
      bio: z.string().max(500).optional(),
      dailyGoalMin: z.number().int().min(5).max(480).optional(),
      autoplayNext: z.boolean().optional(),
      playbackSpeed: z.number().min(0.25).max(2).optional(),
      theme: z.enum(["light", "dark", "system"]).optional(),
    })
    .parse(req.body);
  const user = await prisma.user.update({ where: { id: req.user!.id }, data: body });
  res.json({ user: publicUser(user) });
});

router.post("/change-password", requireAuth, async (req, res) => {
  const body = z
    .object({ currentPassword: z.string(), newPassword: z.string().min(8).max(100) })
    .parse(req.body);
  if (!(await verifyPassword(body.currentPassword, req.user!.passwordHash))) {
    throw new HttpError(400, "Current password is incorrect");
  }
  await prisma.user.update({
    where: { id: req.user!.id },
    data: { passwordHash: await hashPassword(body.newPassword) },
  });
  res.json({ ok: true });
});

router.post("/forgot-password", async (req, res) => {
  const { email } = z.object({ email: z.string().email() }).parse(req.body);
  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  const message = "If that account exists, a reset token was created for local development.";
  if (!user) return res.json({ message });
  const raw = crypto.randomBytes(24).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(raw).digest("hex");
  await prisma.passwordResetToken.create({
    data: {
      userId: user.id,
      tokenHash,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    },
  });
  const includeToken = process.env.NODE_ENV !== "production";
  res.json({ message, ...(includeToken ? { resetToken: raw } : {}) });
});

router.post("/reset-password", async (req, res) => {
  const body = z
    .object({ token: z.string().min(10), newPassword: z.string().min(8).max(100) })
    .parse(req.body);
  const tokenHash = crypto.createHash("sha256").update(body.token).digest("hex");
  const row = await prisma.passwordResetToken.findUnique({ where: { tokenHash } });
  if (!row || row.used || row.expiresAt < new Date()) {
    throw new HttpError(400, "Reset token is invalid or expired");
  }
  await prisma.$transaction([
    prisma.user.update({
      where: { id: row.userId },
      data: { passwordHash: await hashPassword(body.newPassword) },
    }),
    prisma.passwordResetToken.update({ where: { id: row.id }, data: { used: true } }),
  ]);
  res.json({ ok: true });
});

export default router;
