import { Router } from "express";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import multer from "multer";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { HttpError } from "../lib/httpError.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { config, IMAGE_MIMES, SUB_EXTS, VIDEO_EXTS, VIDEO_MIMES } from "../config.js";
import { removeDir, removeFile, safeJoin, slugify } from "../lib/storage.js";
import { hashPassword } from "../lib/auth.js";

const router = Router();
router.use(requireAuth, requireRole("ADMIN"));

const disk = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, path.join(config.storageDir, "tmp")),
  filename: (_req, file, cb) => cb(null, `${randomUUID()}${path.extname(file.originalname)}`),
});
const upload = multer({
  storage: disk,
  limits: { fileSize: config.maxVideoMb * 1024 * 1024 },
});

const emptyId = z
  .string()
  .optional()
  .nullable()
  .transform((v) => (v === "" ? null : v));

const videoMeta = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(8000).optional(),
  instructor: z.string().max(120).optional(),
  tags: z.string().max(500).optional(),
  keywords: z.string().max(500).optional(),
  visibility: z.enum(["PUBLIC", "PRIVATE", "UNLISTED"]).optional(),
  status: z.enum(["DRAFT", "PUBLISHED"]).optional(),
  scheduledAt: z.string().datetime().optional().nullable(),
  courseId: emptyId,
  subjectId: emptyId,
  chapterId: emptyId,
  topicId: emptyId,
  notesText: z.string().max(8000).optional(),
  durationSec: z.number().int().min(0).optional(),
});

router.get("/analytics", async (_req, res) => {
  const [students, videos, subjects, courses, views, drafts, published] = await Promise.all([
    prisma.user.count({ where: { role: "STUDENT" } }),
    prisma.video.count(),
    prisma.subject.count(),
    prisma.course.count(),
    prisma.video.aggregate({ _sum: { viewCount: true } }),
    prisma.video.count({ where: { status: "DRAFT" } }),
    prisma.video.count({ where: { status: "PUBLISHED" } }),
  ]);
  const [popular, completions, recentStudents, recentVideos] = await Promise.all([
    prisma.video.findMany({ orderBy: { viewCount: "desc" }, take: 8, select: { id: true, title: true, viewCount: true } }),
    prisma.watchProgress.count({ where: { completed: true } }),
    prisma.user.findMany({
      where: { role: "STUDENT" },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { id: true, name: true, email: true, createdAt: true },
    }),
    prisma.video.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { id: true, title: true, status: true, createdAt: true, viewCount: true },
    }),
  ]);
  res.json({
    totals: {
      students,
      videos,
      subjects,
      courses,
      views: views._sum.viewCount ?? 0,
      drafts,
      published,
      completions,
    },
    popular,
    recentStudents,
    recentVideos,
  });
});

router.get("/students", async (req, res) => {
  const q = String(req.query.q ?? "");
  const students = await prisma.user.findMany({
    where: {
      role: "STUDENT",
      OR: q ? [{ name: { contains: q } }, { email: { contains: q } }] : undefined,
    },
    orderBy: { createdAt: "desc" },
    select: { id: true, name: true, email: true, createdAt: true, _count: { select: { watchProgress: true } } },
  });
  res.json({ students });
});

router.patch("/students/:id", async (req, res) => {
  const body = z
    .object({
      name: z.string().min(2).optional(),
      role: z.enum(["ADMIN", "STUDENT"]).optional(),
      password: z.string().min(8).optional(),
    })
    .parse(req.body);
  const data: Record<string, unknown> = {};
  if (body.name) data.name = body.name;
  if (body.role) data.role = body.role;
  if (body.password) data.passwordHash = await hashPassword(body.password);
  const user = await prisma.user.update({ where: { id: String(req.params.id) }, data });
  res.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});

router.delete("/students/:id", async (req, res) => {
  if (String(req.params.id) === req.user!.id) throw new HttpError(400, "You cannot delete your own account here");
  await prisma.user.delete({ where: { id: String(req.params.id) } });
  res.json({ ok: true });
});

router.post("/courses", async (req, res) => {
  const body = z.object({ title: z.string().min(1), description: z.string().optional(), instructor: z.string().optional() }).parse(req.body);
  const course = await prisma.course.create({
    data: { ...body, slug: slugify(body.title) + "-" + randomUUID().slice(0, 6) },
  });
  res.status(201).json({ course });
});
router.patch("/courses/:id", async (req, res) => {
  const course = await prisma.course.update({ where: { id: String(req.params.id) }, data: req.body });
  res.json({ course });
});
router.delete("/courses/:id", async (req, res) => {
  await prisma.course.delete({ where: { id: String(req.params.id) } });
  res.json({ ok: true });
});
router.get("/courses", async (_req, res) => {
  res.json({ courses: await prisma.course.findMany({ orderBy: { title: "asc" }, include: { _count: { select: { subjects: true, videos: true } } } }) });
});

router.post("/subjects", async (req, res) => {
  const body = z
    .object({
      title: z.string().min(1),
      description: z.string().optional(),
      icon: z.string().optional(),
      color: z.string().optional(),
      courseId: z.string().optional().nullable(),
    })
    .parse(req.body);
  const subject = await prisma.subject.create({
    data: { ...body, slug: slugify(body.title) + "-" + randomUUID().slice(0, 6) },
  });
  res.status(201).json({ subject });
});
router.patch("/subjects/:id", async (req, res) => {
  const subject = await prisma.subject.update({ where: { id: String(req.params.id) }, data: req.body });
  res.json({ subject });
});
router.delete("/subjects/:id", async (req, res) => {
  await prisma.subject.delete({ where: { id: String(req.params.id) } });
  res.json({ ok: true });
});
router.get("/subjects", async (_req, res) => {
  res.json({
    subjects: await prisma.subject.findMany({
      orderBy: { title: "asc" },
      include: { course: true, chapters: { orderBy: { order: "asc" }, include: { topics: { orderBy: { order: "asc" } } } } },
    }),
  });
});

router.post("/chapters", async (req, res) => {
  const body = z
    .object({ title: z.string().min(1), subjectId: z.string(), description: z.string().optional(), order: z.number().optional() })
    .parse(req.body);
  const chapter = await prisma.chapter.create({ data: body });
  res.status(201).json({ chapter });
});
router.patch("/chapters/:id", async (req, res) => {
  res.json({ chapter: await prisma.chapter.update({ where: { id: String(req.params.id) }, data: req.body }) });
});
router.delete("/chapters/:id", async (req, res) => {
  await prisma.chapter.delete({ where: { id: String(req.params.id) } });
  res.json({ ok: true });
});

router.post("/topics", async (req, res) => {
  const body = z
    .object({ title: z.string().min(1), chapterId: z.string(), description: z.string().optional(), order: z.number().optional() })
    .parse(req.body);
  res.status(201).json({ topic: await prisma.topic.create({ data: body }) });
});
router.patch("/topics/:id", async (req, res) => {
  res.json({ topic: await prisma.topic.update({ where: { id: String(req.params.id) }, data: req.body }) });
});
router.delete("/topics/:id", async (req, res) => {
  await prisma.topic.delete({ where: { id: String(req.params.id) } });
  res.json({ ok: true });
});

router.get("/videos", async (req, res) => {
  const q = String(req.query.q ?? "");
  const status = String(req.query.status ?? "");
  const visibility = String(req.query.visibility ?? "");
  const page = Math.max(1, Number(req.query.page ?? 1));
  const pageSize = Math.min(50, Math.max(1, Number(req.query.pageSize ?? 12)));
  const where: Record<string, unknown> = {};
  if (q) where.OR = [{ title: { contains: q } }, { tags: { contains: q } }, { description: { contains: q } }];
  if (status === "DRAFT" || status === "PUBLISHED") where.status = status;
  if (visibility === "PUBLIC" || visibility === "PRIVATE" || visibility === "UNLISTED") where.visibility = visibility;
  const [total, videos] = await Promise.all([
    prisma.video.count({ where }),
    prisma.video.findMany({
      where,
      include: { subject: true, course: true, chapter: true, variants: true, _count: { select: { subtitles: true } } },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);
  res.json({ videos, total, page, pageSize });
});

router.get("/videos/:id", async (req, res) => {
  const video = await prisma.video.findUnique({
    where: { id: String(req.params.id) },
    include: { variants: true, subtitles: true, materials: true, accessList: { include: { user: { select: { id: true, email: true, name: true } } } } },
  });
  if (!video) throw new HttpError(404, "Video not found");
  res.json({ video });
});

router.post("/videos", async (req, res) => {
  const body = videoMeta.parse(req.body);
  const video = await prisma.video.create({
    data: {
      ...body,
      scheduledAt: body.scheduledAt ? new Date(body.scheduledAt) : null,
      uploadedById: req.user!.id,
      publishedAt: body.status === "PUBLISHED" ? new Date() : null,
    },
  });
  res.status(201).json({ video });
});

router.patch("/videos/:id", async (req, res) => {
  const body = videoMeta.partial().parse(req.body);
  const current = await prisma.video.findUnique({ where: { id: String(req.params.id) } });
  if (!current) throw new HttpError(404, "Video not found");
  const video = await prisma.video.update({
    where: { id: String(req.params.id) },
    data: {
      ...body,
      scheduledAt: body.scheduledAt === undefined ? undefined : body.scheduledAt ? new Date(body.scheduledAt) : null,
      publishedAt: body.status === "PUBLISHED" && !current.publishedAt ? new Date() : undefined,
    },
  });
  res.json({ video });
});

router.post("/videos/bulk", async (req, res) => {
  const body = z
    .object({
      ids: z.array(z.string()).min(1),
      action: z.enum(["publish", "unpublish", "delete", "public", "private"]),
    })
    .parse(req.body);
  if (body.action === "delete") {
    for (const id of body.ids) await deleteVideo(id);
    return res.json({ ok: true });
  }
  const data =
    body.action === "publish"
      ? { status: "PUBLISHED" as const, publishedAt: new Date() }
      : body.action === "unpublish"
        ? { status: "DRAFT" as const }
        : body.action === "public"
          ? { visibility: "PUBLIC" as const }
          : { visibility: "PRIVATE" as const };
  await prisma.video.updateMany({ where: { id: { in: body.ids } }, data });
  res.json({ ok: true });
});

async function deleteVideo(id: string) {
  const video = await prisma.video.findUnique({
    where: { id },
    include: { variants: true, subtitles: true, materials: true },
  });
  if (!video) return;
  for (const v of video.variants) await removeFile(v.filePath);
  for (const s of video.subtitles) await removeFile(s.filePath);
  for (const m of video.materials) await removeFile(m.filePath);
  await removeFile(video.thumbnailPath);
  await prisma.video.delete({ where: { id } });
}

router.delete("/videos/:id", async (req, res) => {
  await deleteVideo(String(req.params.id));
  res.json({ ok: true });
});

router.post("/videos/:id/access", async (req, res) => {
  const { email } = z.object({ email: z.string().email() }).parse(req.body);
  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  if (!user) throw new HttpError(404, "Student not found");
  const row = await prisma.videoAccess.upsert({
    where: { videoId_userId: { videoId: String(req.params.id), userId: user.id } },
    update: {},
    create: { videoId: String(req.params.id), userId: user.id },
  });
  res.json({ access: row });
});

router.delete("/videos/:id/access/:userId", async (req, res) => {
  await prisma.videoAccess.deleteMany({ where: { videoId: String(req.params.id), userId: String(req.params.userId) } });
  res.json({ ok: true });
});

router.post("/uploads/init", async (req, res) => {
  const body = z
    .object({
      fileName: z.string(),
      mimeType: z.string(),
      totalSize: z.number().int().min(1),
      quality: z.string().default("source"),
      videoId: z.string().optional(),
    })
    .parse(req.body);
  const ext = path.extname(body.fileName).toLowerCase();
  if (!VIDEO_EXTS.has(ext) && !VIDEO_MIMES.has(body.mimeType)) {
    throw new HttpError(400, "Unsupported video format. Use MP4, WebM, MOV, MKV, or OGG.");
  }
  if (body.totalSize > config.maxVideoMb * 1024 * 1024) {
    throw new HttpError(400, `File exceeds ${config.maxVideoMb} MB limit`);
  }
  const id = randomUUID();
  const tempDir = safeJoin(config.storageDir, "tmp", id);
  fs.mkdirSync(tempDir, { recursive: true });
  const job = await prisma.uploadJob.create({
    data: {
      id,
      videoId: body.videoId,
      quality: body.quality,
      fileName: body.fileName,
      mimeType: body.mimeType,
      totalSize: body.totalSize,
      tempDir,
      createdById: req.user!.id,
      status: "UPLOADING",
    },
  });
  res.status(201).json({ uploadId: job.id, chunkSize: 1024 * 1024 });
});

router.put("/uploads/:id/chunk", async (req, res) => {
  const job = await prisma.uploadJob.findUnique({ where: { id: String(req.params.id) } });
  if (!job || job.createdById !== req.user!.id) throw new HttpError(404, "Upload job not found");
  if (job.status === "CANCELLED") throw new HttpError(400, "Upload was cancelled");
  if (job.status === "COMPLETED") throw new HttpError(400, "This upload has already completed");
  const index = Number(req.headers["x-chunk-index"] ?? req.query.index);
  if (!Number.isInteger(index) || index < 0) throw new HttpError(400, "A valid non-negative chunk index is required");
  const dest = path.join(job.tempDir, `${String(index).padStart(6, "0")}.part`);
  await fsp.mkdir(job.tempDir, { recursive: true });
  await new Promise<void>((resolve, reject) => {
    const ws = fs.createWriteStream(dest);
    req.pipe(ws);
    ws.on("finish", () => resolve());
    ws.on("error", reject);
    req.on("error", reject);
  });
  // Recalculate from disk so retrying a failed chunk cannot inflate the received byte count.
  const parts = (await fsp.readdir(job.tempDir)).filter((f) => f.endsWith(".part"));
  let received = 0;
  for (const part of parts) received += (await fsp.stat(path.join(job.tempDir, part))).size;
  if (received > job.totalSize) throw new HttpError(400, "Uploaded data exceeds the expected file size");
  const updated = await prisma.uploadJob.update({
    where: { id: job.id },
    data: { received, status: "UPLOADING" },
  });
  res.json({ received: updated.received, totalSize: updated.totalSize });
});

router.post("/uploads/:id/complete", async (req, res) => {
  const job = await prisma.uploadJob.findUnique({ where: { id: String(req.params.id) } });
  if (!job || job.createdById !== req.user!.id) throw new HttpError(404, "Upload job not found");
  if (job.status === "CANCELLED") throw new HttpError(400, "Upload was cancelled");
  if (job.status === "COMPLETED" && job.videoId) {
    const existingVideo = await prisma.video.findUnique({ where: { id: job.videoId }, include: { variants: true } });
    if (existingVideo) return res.json({ video: existingVideo, upload: { id: job.id, status: "COMPLETED" } });
  }
  const parts = (await fsp.readdir(job.tempDir)).filter((f) => f.endsWith(".part")).sort();
  if (!parts.length) throw new HttpError(400, "No video data was received. Select the file and try again.");
  let received = 0;
  for (const part of parts) received += (await fsp.stat(path.join(job.tempDir, part))).size;
  if (received !== job.totalSize) {
    throw new HttpError(400, `Upload is incomplete (${received} of ${job.totalSize} bytes received). Retry the upload before finishing.`);
  }
  const ext = path.extname(job.fileName) || ".mp4";
  const finalPath = safeJoin(config.storageDir, "videos", `${job.id}${ext}`);
  await fsp.mkdir(path.dirname(finalPath), { recursive: true });
  const out = fs.createWriteStream(finalPath);
  for (const part of parts) {
    await new Promise<void>((resolve, reject) => {
      const rs = fs.createReadStream(path.join(job.tempDir, part));
      const onOutError = (error: Error) => { rs.destroy(); reject(error); };
      out.once("error", onOutError);
      rs.once("end", () => { out.off("error", onOutError); resolve(); });
      rs.once("error", (error) => { out.off("error", onOutError); reject(error); });
      rs.pipe(out, { end: false });
    });
  }
  await new Promise<void>((resolve, reject) => {
    out.once("error", reject);
    out.end(() => resolve());
  });
  const stat = await fsp.stat(finalPath);
  if (stat.size !== job.totalSize) {
    await removeFile(finalPath);
    throw new HttpError(500, "The saved video size does not match the uploaded file. Please retry.");
  }
  await removeDir(job.tempDir);

  let videoId = job.videoId;
  if (!videoId) {
    const created = await prisma.video.create({
      data: {
        title: path.parse(job.fileName).name,
        uploadedById: req.user!.id,
        status: "DRAFT",
      },
    });
    videoId = created.id;
  }
  const quality = job.quality === "source" ? "source" : job.quality;
  await prisma.videoVariant.deleteMany({ where: { videoId, quality } });
  await prisma.videoVariant.create({
    data: {
      videoId,
      quality,
      mimeType: job.mimeType || "video/mp4",
      filePath: finalPath,
      fileSize: stat.size,
      isSource: quality === "source",
    },
  });
  await prisma.uploadJob.update({
    where: { id: job.id },
    data: { status: "COMPLETED", finalPath, videoId, received: stat.size },
  });
  const video = await prisma.video.findUnique({ where: { id: videoId }, include: { variants: true } });
  res.json({ video, upload: { id: job.id, status: "COMPLETED" } });
});

router.post("/uploads/:id/cancel", async (req, res) => {
  const job = await prisma.uploadJob.findUnique({ where: { id: String(req.params.id) } });
  if (!job) throw new HttpError(404, "Upload job not found");
  await removeDir(job.tempDir);
  await prisma.uploadJob.update({ where: { id: job.id }, data: { status: "CANCELLED" } });
  res.json({ ok: true });
});

router.post("/videos/:id/thumbnail", upload.single("file"), async (req, res) => {
  if (!req.file) throw new HttpError(400, "Thumbnail file required");
  if (!IMAGE_MIMES.has(req.file.mimetype)) {
    await removeFile(req.file.path);
    throw new HttpError(400, "Thumbnail must be JPEG, PNG, WebP, or GIF");
  }
  const dest = safeJoin(config.storageDir, "thumbs", `${String(req.params.id)}${path.extname(req.file.originalname)}`);
  await fsp.rename(req.file.path, dest);
  const video = await prisma.video.findUnique({ where: { id: String(req.params.id) } });
  if (video?.thumbnailPath && video.thumbnailPath !== dest) await removeFile(video.thumbnailPath);
  await prisma.video.update({ where: { id: String(req.params.id) }, data: { thumbnailPath: dest } });
  res.json({ ok: true, thumbnailUrl: `/api/media/thumb/${String(req.params.id)}` });
});

router.post("/videos/:id/subtitles", upload.single("file"), async (req, res) => {
  if (!req.file) throw new HttpError(400, "Subtitle file required");
  const ext = path.extname(req.file.originalname).toLowerCase();
  if (!SUB_EXTS.has(ext)) {
    await removeFile(req.file.path);
    throw new HttpError(400, "Subtitles must be .srt or .vtt");
  }
  const language = String(req.body.language ?? "en");
  const label = String(req.body.label ?? language);
  const dest = safeJoin(config.storageDir, "subs", `${randomUUID()}${ext}`);
  await fsp.rename(req.file.path, dest);
  const subtitle = await prisma.subtitle.create({
    data: {
      videoId: String(req.params.id),
      language,
      label,
      filePath: dest,
      format: ext === ".vtt" ? "vtt" : "srt",
    },
  });
  res.status(201).json({ subtitle });
});

router.delete("/subtitles/:id", async (req, res) => {
  const sub = await prisma.subtitle.findUnique({ where: { id: String(req.params.id) } });
  if (sub) {
    await removeFile(sub.filePath);
    await prisma.subtitle.delete({ where: { id: sub.id } });
  }
  res.json({ ok: true });
});

router.post("/videos/:id/materials", upload.single("file"), async (req, res) => {
  if (!req.file) throw new HttpError(400, "File required");
  const dest = safeJoin(config.storageDir, "materials", `${randomUUID()}${path.extname(req.file.originalname)}`);
  await fsp.rename(req.file.path, dest);
  const material = await prisma.material.create({
    data: {
      videoId: String(req.params.id),
      title: String(req.body.title ?? req.file.originalname),
      filePath: dest,
      mimeType: req.file.mimetype,
      fileSize: req.file.size,
    },
  });
  res.status(201).json({ material });
});

router.delete("/materials/:id", async (req, res) => {
  const material = await prisma.material.findUnique({ where: { id: String(req.params.id) } });
  if (material) {
    await removeFile(material.filePath);
    await prisma.material.delete({ where: { id: material.id } });
  }
  res.json({ ok: true });
});

router.put("/videos/:id/quiz", async (req, res) => {
  const body = z
    .object({
      title: z.string().min(1),
      questions: z
        .array(
          z.object({
            prompt: z.string().min(1),
            options: z.array(z.string().min(1)).min(2),
            answer: z.number().int().min(0),
          }),
        )
        .min(1),
    })
    .parse(req.body);
  const video = await prisma.video.findUnique({ where: { id: String(req.params.id) } });
  if (!video) throw new HttpError(404, "Video not found");
  await prisma.quiz.deleteMany({ where: { videoId: video.id } });
  const quiz = await prisma.quiz.create({
    data: {
      videoId: video.id,
      title: body.title,
      questions: {
        create: body.questions.map((q, i) => ({
          prompt: q.prompt,
          options: JSON.stringify(q.options),
          answer: q.answer,
          order: i,
        })),
      },
    },
    include: { questions: true },
  });
  res.json({ quiz });
});

router.get("/videos/:id/quiz", async (req, res) => {
  const quiz = await prisma.quiz.findUnique({
    where: { videoId: String(req.params.id) },
    include: { questions: { orderBy: { order: "asc" } } },
  });
  res.json({
    quiz: quiz
      ? {
          ...quiz,
          questions: quiz.questions.map((q) => ({ ...q, options: JSON.parse(q.options) as string[] })),
        }
      : null,
  });
});

router.post("/announcements", async (req, res) => {
  const body = z.object({ title: z.string().min(1), body: z.string().min(1), published: z.boolean().optional() }).parse(req.body);
  const row = await prisma.announcement.create({ data: { ...body, authorId: req.user!.id } });
  res.status(201).json({ announcement: row });
});

router.get("/announcements", async (_req, res) => {
  res.json({ announcements: await prisma.announcement.findMany({ orderBy: { createdAt: "desc" } }) });
});

router.delete("/announcements/:id", async (req, res) => {
  await prisma.announcement.delete({ where: { id: String(req.params.id) } });
  res.json({ ok: true });
});

router.get("/feedback", async (_req, res) => {
  res.json({
    feedback: await prisma.feedback.findMany({
      orderBy: { createdAt: "desc" },
      include: { user: { select: { name: true, email: true } } },
    }),
  });
});

export default router;
