import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import type { Role } from "@prisma/client";
import type { Request, Response } from "express";
import { config } from "../config.js";
import { prisma } from "./prisma.js";
import { HttpError } from "./httpError.js";

export type TokenPayload = { sub: string; role: Role; email: string };

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export function signToken(payload: TokenPayload) {
  return jwt.sign(payload, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn as jwt.SignOptions["expiresIn"],
  });
}

export function setAuthCookie(res: Response, token: string) {
  res.cookie(config.cookieName, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: config.nodeEnv === "production",
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/",
  });
}

export function clearAuthCookie(res: Response) {
  res.clearCookie(config.cookieName, { path: "/" });
}

export function readToken(req: Request): string | null {
  const cookie = req.cookies?.[config.cookieName];
  if (typeof cookie === "string" && cookie) return cookie;
  const header = req.headers.authorization;
  if (header?.startsWith("Bearer ")) return header.slice(7);
  return null;
}

export function verifyToken(token: string): TokenPayload {
  try {
    return jwt.verify(token, config.jwtSecret) as TokenPayload;
  } catch {
    throw new HttpError(401, "Invalid or expired session");
  }
}

export async function getUserFromRequest(req: Request) {
  const token = readToken(req);
  if (!token) return null;
  const payload = verifyToken(token);
  const user = await prisma.user.findUnique({ where: { id: payload.sub } });
  return user;
}

export function publicUser(user: {
  id: string;
  email: string;
  name: string;
  role: Role;
  bio: string | null;
  dailyGoalMin: number;
  autoplayNext: boolean;
  playbackSpeed: number;
  theme: string;
  createdAt: Date;
}) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    bio: user.bio,
    dailyGoalMin: user.dailyGoalMin,
    autoplayNext: user.autoplayNext,
    playbackSpeed: user.playbackSpeed,
    theme: user.theme,
    createdAt: user.createdAt,
  };
}
