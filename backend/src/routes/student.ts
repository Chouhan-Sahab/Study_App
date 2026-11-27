import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { studentLibraryWhere } from "../lib/visibility.js";
import { requireAuth } from "../middleware/auth.js";
import { HttpError } from "../lib/httpError.js";

const router = Router();
router.use(requireAuth);

router.get("/dashboard", async (req, res) => {
  const userId = req.user!.id;
  const pub = studentLibraryWhere();
  const [continueWatching, recentHistory, recentlyAdded, favourites, subjects, announcements, progress] =
    await Promise.all([
      prisma.watchProgress.findMany({
        where: { userId, completed: false, percent: { gt: 0 }, video: pub },
        include: { video: { include: { subject: true } } },
        orderBy: { updatedAt: "desc" },
        take: 8,
      }),
      prisma.watchHistory.findMany({
        where: { userId, video: pub },
        include: { video: { include: { subject: true } } },
        orderBy: { watchedAt: "desc" },
        take: 8,
      }),
      prisma.video.findMany({
        where: pub,
        include: { subject: true },
        orderBy: { createdAt: "desc" },
        take: 8,
      }),
      prisma.favourite.findMany({
        where: { userId, video: pub },
        include: { video: { include: { subject: true } } },
        orderBy: { createdAt: "desc" },
        take: 8,
      }),
      prisma.subject.findMany({ where: { published: true }, orderBy: { title: "asc" } }),
      prisma.announcement.findMany({
        where: { published: true },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
      prisma.watchProgress.findMany({ where: { userId } }),
    ]);

  const completed = progress.filter((p) => p.completed).length;
  const withThumb = <T extends { id: string; thumbnailPath: string | null }>(video: T) => ({
    ...video,
    thumbnailUrl: video.thumbnailPath ? `/api/media/thumb/${video.id}` : null,
  });
  const courses = await prisma.course.findMany({
    where: { published: true },
    include: { subjects: { where: { published: true }, take: 6 } },
    orderBy: { title: "asc" },
  });
  res.json({
    continueWatching: continueWatching.map((p) => ({
      ...withThumb(p.video),
      progress: { percent: p.percent, positionSec: p.positionSec, completed: p.completed },
    })),
    recentlyWatched: recentHistory.map((h) => withThumb(h.video)),
    recentlyAdded: recentlyAdded.map(withThumb),
    favourites: favourites.map((f) => withThumb(f.video)),
    subjects,
    courses,
    announcements,
    stats: {
      completedLectures: completed,
      inProgress: progress.filter((p) => !p.completed && p.percent > 0).length,
      dailyGoalMin: req.user!.dailyGoalMin,
    },
  });
});

router.get("/history", async (req, res) => {
  const page = Math.max(1, Number(req.query.page ?? 1));
  const items = await prisma.watchHistory.findMany({
    where: { userId: req.user!.id },
    include: { video: { include: { subject: true } } },
    orderBy: { watchedAt: "desc" },
    skip: (page - 1) * 20,
    take: 20,
  });
  res.json({ history: items });
});

router.get("/favourites", async (req, res) => {
  const items = await prisma.favourite.findMany({
    where: { userId: req.user!.id },
    include: { video: { include: { subject: true } } },
    orderBy: { createdAt: "desc" },
  });
  res.json({ favourites: items });
});

router.post("/favourites/:videoId", async (req, res) => {
  const video = await prisma.video.findUnique({ where: { id: String(req.params.videoId) } });
  if (!video) throw new HttpError(404, "Video not found");
  const row = await prisma.favourite.upsert({
    where: { userId_videoId: { userId: req.user!.id, videoId: video.id } },
    update: {},
    create: { userId: req.user!.id, videoId: video.id },
  });
  res.json({ favourite: row });
});

router.delete("/favourites/:videoId", async (req, res) => {
  await prisma.favourite.deleteMany({
    where: { userId: req.user!.id, videoId: String(req.params.videoId) },
  });
  res.json({ ok: true });
});

router.get("/progress", async (req, res) => {
  const rows = await prisma.watchProgress.findMany({
    where: { userId: req.user!.id },
    include: { video: { include: { subject: true, course: true } } },
  });
  const bySubject = new Map<string, { title: string; total: number; completed: number }>();
  for (const r of rows) {
    const key = r.video.subjectId ?? "none";
    const title = r.video.subject?.title ?? "Uncategorised";
    const cur = bySubject.get(key) ?? { title, total: 0, completed: 0 };
    cur.total += 1;
    if (r.completed) cur.completed += 1;
    bySubject.set(key, cur);
  }
  res.json({
    items: rows,
    bySubject: [...bySubject.entries()].map(([id, v]) => ({
      subjectId: id,
      ...v,
      percent: v.total ? Math.round((v.completed / v.total) * 100) : 0,
    })),
  });
});

router.post("/progress/:videoId", async (req, res) => {
  const body = z
    .object({
      positionSec: z.number().min(0),
      durationSec: z.number().min(0).optional(),
      completed: z.boolean().optional(),
    })
    .parse(req.body);
  const video = await prisma.video.findUnique({ where: { id: String(req.params.videoId) } });
  if (!video) throw new HttpError(404, "Video not found");
  const duration = body.durationSec ?? video.durationSec ?? 0;
  const percent = duration > 0 ? Math.min(100, (body.positionSec / duration) * 100) : 0;
  const autoComplete = percent >= 90;
  const completed = body.completed ?? autoComplete;
  const row = await prisma.watchProgress.upsert({
    where: { userId_videoId: { userId: req.user!.id, videoId: video.id } },
    update: {
      positionSec: body.positionSec,
      durationSec: duration || null,
      percent,
      completed,
      completedAt: completed ? new Date() : null,
    },
    create: {
      userId: req.user!.id,
      videoId: video.id,
      positionSec: body.positionSec,
      durationSec: duration || null,
      percent,
      completed,
      completedAt: completed ? new Date() : null,
    },
  });
  const last = await prisma.watchHistory.findFirst({
    where: { userId: req.user!.id, videoId: video.id },
    orderBy: { watchedAt: "desc" },
  });
  if (!last || Date.now() - last.watchedAt.getTime() > 15 * 60 * 1000) {
    await prisma.watchHistory.create({ data: { userId: req.user!.id, videoId: video.id } });
  } else {
    await prisma.watchHistory.update({ where: { id: last.id }, data: { watchedAt: new Date() } });
  }
  if (duration && !video.durationSec) {
    await prisma.video.update({ where: { id: video.id }, data: { durationSec: Math.round(duration) } });
  }
  res.json({ progress: row });
});

router.post("/complete/:videoId", async (req, res) => {
  const video = await prisma.video.findUnique({ where: { id: String(req.params.videoId) } });
  if (!video) throw new HttpError(404, "Video not found");
  const row = await prisma.watchProgress.upsert({
    where: { userId_videoId: { userId: req.user!.id, videoId: video.id } },
    update: { completed: true, percent: 100, completedAt: new Date() },
    create: {
      userId: req.user!.id,
      videoId: video.id,
      completed: true,
      percent: 100,
      completedAt: new Date(),
    },
  });
  res.json({ progress: row });
});

router.get("/notes/:videoId", async (req, res) => {
  const notes = await prisma.note.findMany({
    where: { userId: req.user!.id, videoId: String(req.params.videoId) },
    orderBy: { createdAt: "desc" },
  });
  res.json({ notes });
});

router.post("/notes/:videoId", async (req, res) => {
  const body = z
    .object({ body: z.string().min(1).max(4000), timestampSec: z.number().min(0).optional() })
    .parse(req.body);
  const note = await prisma.note.create({
    data: { userId: req.user!.id, videoId: String(req.params.videoId), ...body },
  });
  res.status(201).json({ note });
});

router.delete("/notes/:id", async (req, res) => {
  await prisma.note.deleteMany({ where: { id: String(req.params.id), userId: req.user!.id } });
  res.json({ ok: true });
});

router.get("/bookmarks/:videoId", async (req, res) => {
  const bookmarks = await prisma.bookmark.findMany({
    where: { userId: req.user!.id, videoId: String(req.params.videoId) },
    orderBy: { timestampSec: "asc" },
  });
  res.json({ bookmarks });
});

router.post("/bookmarks/:videoId", async (req, res) => {
  const body = z
    .object({ timestampSec: z.number().min(0), label: z.string().max(120).optional() })
    .parse(req.body);
  const bookmark = await prisma.bookmark.create({
    data: { userId: req.user!.id, videoId: String(req.params.videoId), ...body },
  });
  res.status(201).json({ bookmark });
});

router.delete("/bookmarks/:id", async (req, res) => {
  await prisma.bookmark.deleteMany({ where: { id: String(req.params.id), userId: req.user!.id } });
  res.json({ ok: true });
});

export default router;
