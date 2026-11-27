import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import type { Request, Response } from "express";
import { config } from "../config.js";
import { HttpError } from "./httpError.js";

export function safeJoin(base: string, ...parts: string[]) {
  const resolved = path.resolve(base, ...parts);
  if (!resolved.startsWith(path.resolve(base))) {
    throw new HttpError(400, "Invalid file path");
  }
  return resolved;
}

export async function removeFile(filePath?: string | null) {
  if (!filePath) return;
  try {
    await fsp.unlink(filePath);
  } catch {
    /* already gone */
  }
}

export async function removeDir(dir?: string | null) {
  if (!dir) return;
  await fsp.rm(dir, { recursive: true, force: true });
}

export async function streamRange(req: Request, res: Response, filePath: string, mimeType: string) {
  const stat = await fsp.stat(filePath);
  const fileSize = stat.size;
  const range = req.headers.range;

  res.setHeader("Accept-Ranges", "bytes");
  res.setHeader("Content-Type", mimeType);
  res.setHeader("Cache-Control", "private, max-age=0, no-store");

  if (!range) {
    res.setHeader("Content-Length", fileSize);
    res.status(200);
    await pipeline(fs.createReadStream(filePath), res);
    return;
  }

  const match = /bytes=(\d*)-(\d*)/.exec(range);
  if (!match) throw new HttpError(416, "Invalid range");
  const start = match[1] ? Number(match[1]) : 0;
  const end = match[2] ? Number(match[2]) : Math.min(start + 1024 * 1024 - 1, fileSize - 1);
  if (start >= fileSize || end >= fileSize || start > end) {
    res.setHeader("Content-Range", `bytes */${fileSize}`);
    throw new HttpError(416, "Range not satisfiable");
  }
  const chunkSize = end - start + 1;
  res.status(206);
  res.setHeader("Content-Range", `bytes ${start}-${end}/${fileSize}`);
  res.setHeader("Content-Length", chunkSize);
  await pipeline(fs.createReadStream(filePath, { start, end }), res);
}

export function slugify(input: string) {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80) || "item";
}

export { config };
