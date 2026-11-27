import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { studentLibraryWhere } from "../lib/visibility.js";
import { optionalAuth, requireAuth } from "../middleware/auth.js";
import { HttpError } from "../lib/httpError.js";

const router = Router();

function videoCard(v: {
  id: string;
  title: string;
  description: string | null;
  instructor: string | null;
  durationSec: number | null;
  thumbnailPath: string | null;
  viewCount: number;
  createdAt: Date;
  tags: string;
  subject?: { title: string; slug: string; icon: string; color: string } | null;
  chapter?: { title: string } | null;
}) {
  return {
    id: v.id,
    title: v.title,
    description: v.description,
    instructor: v.instructor,
    durationSec: v.durationSec,
    thumbnailUrl: v.thumbnailPath ? `/api/media/thumb/${v.id}` : null,
    viewCount: v.viewCount,
    createdAt: v.createdAt,
    tags: v.tags,
    subject: v.subject,
    chapter: v.chapter,
  };
}

router.get("/courses", async (_req, res) => {
  const courses = await prisma.course.findMany({
    where: { published: true },
    include: {
      subjects: { where: { published: true }, include: { _count: { select: { videos: true } } } },
      _count: { select: { videos: true, subjects: true } },
    },
    orderBy: { title: "asc" },
  });
  res.json({ courses });
});

router.get("/courses/:slug", async (req, res) => {
  const course = await prisma.course.findUnique({
    where: { slug: String(req.params.slug) },
    include: {
      subjects: {
        where: { published: true },
        include: {
          videos: { where: studentLibraryWhere(), select: { durationSec: true } },
        },
      },
    },
  });
  if (!course || !course.published) throw new HttpError(404, "Course not found");
  res.json({
    course: {
      ...course,
      subjects: course.subjects.map((s) => ({
        id: s.id,
        title: s.title,
        slug: s.slug,
        description: s.description,
        icon: s.icon,
        color: s.color,
        lectureCount: s.videos.length,
        totalDurationSec: s.videos.reduce((n, v) => n + (v.durationSec ?? 0), 0),
      })),
    },
  });
});

router.get("/subjects", async (_req, res) => {
  const where = studentLibraryWhere();
  const subjects = await prisma.subject.findMany({
    where: { published: true },
    include: {
      course: true,
      chapters: { orderBy: { order: "asc" } },
      videos: { where, select: { durationSec: true } },
    },
    orderBy: { title: "asc" },
  });
  res.json({
    subjects: subjects.map((s) => ({
      id: s.id,
      title: s.title,
      slug: s.slug,
      description: s.description,
      icon: s.icon,
      color: s.color,
      course: s.course ? { id: s.course.id, title: s.course.title, slug: s.course.slug } : null,
      chapterCount: s.chapters.length,
      lectureCount: s.videos.length,
      totalDurationSec: s.videos.reduce((n, v) => n + (v.durationSec ?? 0), 0),
    })),
  });
});

router.get("/subjects/:slug", optionalAuth, async (req, res) => {
  const subject = await prisma.subject.findUnique({
    where: { slug: String(req.params.slug) },
    include: {
      course: true,
      chapters: {
        orderBy: { order: "asc" },
        include: {
          topics: { orderBy: { order: "asc" } },
          videos: {
            where: studentLibraryWhere(),
            orderBy: { createdAt: "asc" },
            include: { topic: true },
          },
        },
      },
    },
  });
  if (!subject || !subject.published) throw new HttpError(404, "Subject not found");
  const recent = await prisma.video.findMany({
    where: { ...studentLibraryWhere(), subjectId: subject.id },
    orderBy: { createdAt: "desc" },
    take: 6,
  });
  let progress: Record<string, { percent: number; completed: boolean }> = {};
  if (req.user) {
    const rows = await prisma.watchProgress.findMany({
      where: { userId: req.user.id, video: { subjectId: subject.id } },
    });
    for (const r of rows) progress[r.videoId] = { percent: r.percent, completed: r.completed };
  }
  const lectures = subject.chapters.flatMap((c) => c.videos);
  res.json({
    subject: {
      id: subject.id,
      title: subject.title,
      slug: subject.slug,
      description: subject.description,
      icon: subject.icon,
      color: subject.color,
      course: subject.course,
      lectureCount: lectures.length,
      totalDurationSec: lectures.reduce((n, v) => n + (v.durationSec ?? 0), 0),
      chapters: subject.chapters.map((ch) => ({
        id: ch.id,
        title: ch.title,
        description: ch.description,
        order: ch.order,
        topics: ch.topics,
        videos: ch.videos.map((v) => ({
          ...videoCard(v),
          topic: v.topic,
          progress: progress[v.id] ?? null,
        })),
      })),
      recentlyAdded: recent.map(videoCard),
    },
  });
});

router.get("/search", optionalAuth, async (req, res) => {
  const q = String(req.query.q ?? "").trim();
  const subjectId = String(req.query.subjectId ?? "");
  const courseId = String(req.query.courseId ?? "");
  const chapterId = String(req.query.chapterId ?? "");
  const sort = String(req.query.sort ?? "newest");
  const completion = String(req.query.completion ?? "all");
  const page = Math.max(1, Number(req.query.page ?? 1));
  const pageSize = Math.min(50, Math.max(1, Number(req.query.pageSize ?? 12)));

  const where: Record<string, unknown> = {
    AND: [
      studentLibraryWhere(),
      subjectId ? { subjectId } : {},
      courseId ? { courseId } : {},
      chapterId ? { chapterId } : {},
      q
        ? {
            OR: [
              { title: { contains: q } },
              { description: { contains: q } },
              { tags: { contains: q } },
              { keywords: { contains: q } },
              { instructor: { contains: q } },
              { subject: { title: { contains: q } } },
              { course: { title: { contains: q } } },
              { chapter: { title: { contains: q } } },
            ],
          }
        : {},
    ],
  };

  const orderBy =
    sort === "oldest"
      ? { createdAt: "asc" as const }
      : sort === "title"
        ? { title: "asc" as const }
        : sort === "popular"
          ? { viewCount: "desc" as const }
          : { createdAt: "desc" as const };

  const [total, videos] = await Promise.all([
    prisma.video.count({ where }),
    prisma.video.findMany({
      where,
      include: { subject: true, chapter: true, course: true },
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  let items = videos.map(videoCard);
  if (req.user && completion !== "all") {
    const prog = await prisma.watchProgress.findMany({
      where: { userId: req.user.id, videoId: { in: videos.map((v) => v.id) } },
    });
    const map = new Map(prog.map((p) => [p.videoId, p.completed]));
    items = items.filter((v) => (completion === "completed" ? map.get(v.id) : !map.get(v.id)));
  }

  const [courses, subjects] = q
    ? await Promise.all([
        prisma.course.findMany({ where: { published: true, title: { contains: q } }, take: 8 }),
        prisma.subject.findMany({ where: { published: true, title: { contains: q } }, take: 8 }),
      ])
    : [[], []];

  res.json({ videos: items, courses, subjects, total, page, pageSize });
});

router.get("/announcements", async (_req, res) => {
  const announcements = await prisma.announcement.findMany({
    where: { published: true },
    orderBy: { createdAt: "desc" },
    take: 20,
    include: { author: { select: { name: true } } },
  });
  res.json({ announcements });
});

router.post("/feedback", requireAuth, async (req, res) => {
  const { subject, message } = req.body as { subject?: string; message?: string };
  if (!subject || !message) throw new HttpError(400, "Subject and message are required");
  const row = await prisma.feedback.create({
    data: { userId: req.user!.id, subject, message },
  });
  res.status(201).json({ feedback: row });
});

export default router;
