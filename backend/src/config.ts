import dotenv from "dotenv";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(here, "..");
dotenv.config({ path: path.join(backendRoot, ".env") });
dotenv.config({ path: path.resolve(backendRoot, "..", ".env") });

function num(name: string, fallback: number) {
  const v = process.env[name];
  return v ? Number(v) : fallback;
}

export const config = {
  nodeEnv: process.env.NODE_ENV ?? "development",
  port: num("PORT", 4000),
  frontendUrl: process.env.FRONTEND_URL ?? "http://localhost:5173",
  jwtSecret: process.env.JWT_SECRET ?? "dev-only-insecure-secret",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "7d",
  cookieName: process.env.COOKIE_NAME ?? "study_session",
  maxVideoMb: num("MAX_VIDEO_MB", 2048),
  maxThumbnailMb: num("MAX_THUMBNAIL_MB", 8),
  maxSubtitleMb: num("MAX_SUBTITLE_MB", 5),
  maxMaterialMb: num("MAX_MATERIAL_MB", 30),
  storageDir: path.resolve(backendRoot, process.env.STORAGE_DIR ?? "./storage"),
  backendRoot,
};

export function ensureStorage() {
  for (const dir of ["videos", "thumbs", "subs", "materials", "tmp", "avatars"]) {
    fs.mkdirSync(path.join(config.storageDir, dir), { recursive: true });
  }
}

export const VIDEO_MIMES = new Set([
  "video/mp4",
  "video/webm",
  "video/ogg",
  "video/quicktime",
  "video/x-matroska",
]);

export const VIDEO_EXTS = new Set([".mp4", ".webm", ".ogg", ".mov", ".mkv"]);
export const IMAGE_MIMES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
export const SUB_EXTS = new Set([".srt", ".vtt"]);
