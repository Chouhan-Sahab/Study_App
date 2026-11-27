import { Router } from "express";
import path from "node:path";
import { prisma } from "../lib/prisma.js";
import { z } from "zod";
import { canViewVideo, studentLibraryWhere } from "../lib/visibility.js";
import { optionalAuth, requireAuth } from "../middleware/auth.js";
import { HttpError } from "../lib/httpError.js";
import { streamRange } from "../lib/storage.js";
import { ensureVtt, parseVttCues } from "../lib/captions.js";

const router = Router();

router.get("/:id", optionalAuth, async (req, res) => {
  const video = await canViewVideo(req.user, String(req.params.id));
  const subject = video.subjectId
    ? await prisma.subject.findUnique({ where: { id: video.subjectId }, select: { title: true, slug: true } })
    : null;
  await prisma.video.update({ where: { id: video.id }, data: { viewCount: { increment: 1 } } });

  const siblings = video.chapterId
    ? await prisma.video.findMany({
        where:
          req.user?.role === "ADMIN"
            ? { chapterId: video.chapterId }
            : { chapterId: video.chapterId, ...studentLibraryWhere() },
        orderBy: [{ createdAt: "asc" }],
        select: { id: true, title: true, durationSec: true },
      })
    : [];
  const idx = siblings.findIndex((s) => s.id === video.id);
  const quiz = await prisma.quiz.findUnique({
    where: { videoId: video.id },
    select: { id: true, title: true, _count: { select: { questions: true } } },
  });

  let progress = null;
  let favourite = false;
  if (req.user) {
    progress = await prisma.watchProgress.findUnique({
      where: { userId_videoId: { userId: req.user.id, videoId: video.id } },
    });
    favourite = Boolean(
      await prisma.favourite.findUnique({
        where: { userId_videoId: { userId: req.user.id, videoId: video.id } },
      }),
    );
  }

  const related = await prisma.video.findMany({
    where: {
      ...studentLibraryWhere(),
      id: { not: video.id },
      OR: [{ subjectId: video.subjectId ?? undefined }, { chapterId: video.chapterId ?? undefined }],
    },
    take: 8,
    orderBy: { viewCount: "desc" },
  });

  res.json({
    video: {
      id: video.id,
      title: video.title,
      description: video.description,
      instructor: video.instructor,
      tags: video.tags,
      notesText: video.notesText,
      durationSec: video.durationSec,
      viewCount: video.viewCount + 1,
      thumbnailUrl: video.thumbnailPath ? `/api/media/thumb/${video.id}` : null,
      visibility: video.visibility,
      status: video.status,
      subject,
      qualities: video.variants.map((v) => ({
        quality: v.quality,
        mimeType: v.mimeType,
        isSource: v.isSource,
        streamUrl: `/api/videos/${video.id}/stream?quality=${encodeURIComponent(v.quality)}`,
      })),
      subtitles: video.subtitles.map((s) => ({
        id: s.id,
        language: s.language,
        label: s.label,
        url: `/api/videos/${video.id}/captions/${s.id}`,
      })),
      materials: video.materials.map((m) => ({
        id: m.id,
        title: m.title,
        url: `/api/videos/${video.id}/materials/${m.id}`,
      })),
      previous: idx > 0 ? siblings[idx - 1] : null,
      next: idx >= 0 && idx < siblings.length - 1 ? siblings[idx + 1] : null,
      playlist: siblings,
      quiz: quiz ? { id: quiz.id, title: quiz.title, questionCount: quiz._count.questions } : null,
    },
    progress,
    favourite,
    related,
  });
});

router.get("/:id/transcript", optionalAuth, async (req, res) => {
  const video = await canViewVideo(req.user, String(req.params.id));
  const cap = video.subtitles[0];
  if (!cap) return res.json({ cues: [] });
  const vtt = await ensureVtt(cap.filePath, cap.format);
  res.json({ cues: parseVttCues(vtt) });
});

router.get("/:id/quiz", requireAuth, async (req, res) => {
  await canViewVideo(req.user, String(req.params.id));
  const quiz = await prisma.quiz.findUnique({
    where: { videoId: String(req.params.id) },
    include: { questions: { orderBy: { order: "asc" } } },
  });
  if (!quiz) throw new HttpError(404, "No practice quiz for this lecture");
  const hideAnswers = req.user?.role !== "ADMIN";
  res.json({
    quiz: {
      id: quiz.id,
      title: quiz.title,
      questions: quiz.questions.map((q) => ({
        id: q.id,
        prompt: q.prompt,
        options: JSON.parse(q.options) as string[],
        order: q.order,
        ...(hideAnswers ? {} : { answer: q.answer }),
      })),
    },
  });
});

router.post("/:id/quiz/attempt", requireAuth, async (req, res) => {
  await canViewVideo(req.user, String(req.params.id));
  const body = z.object({ answers: z.array(z.number().int()) }).parse(req.body);
  const quiz = await prisma.quiz.findUnique({
    where: { videoId: String(req.params.id) },
    include: { questions: { orderBy: { order: "asc" } } },
  });
  if (!quiz) throw new HttpError(404, "No practice quiz for this lecture");
  let score = 0;
  quiz.questions.forEach((q, i) => {
    if (body.answers[i] === q.answer) score += 1;
  });
  const attempt = await prisma.quizAttempt.create({
    data: { quizId: quiz.id, userId: req.user!.id, score, total: quiz.questions.length },
  });
  res.json({
    attempt,
    results: quiz.questions.map((q, i) => ({
      id: q.id,
      correct: body.answers[i] === q.answer,
      answer: q.answer,
    })),
  });
});

router.get("/:id/stream", optionalAuth, async (req, res) => {
  const video = await canViewVideo(req.user, String(req.params.id));
  const quality = String(req.query.quality ?? "");
  const variant =
    video.variants.find((v) => v.quality === quality) ??
    video.variants.find((v) => v.isSource) ??
    video.variants[0];
  if (!variant) throw new HttpError(404, "No playable file for this lecture");
  await streamRange(req, res, variant.filePath, variant.mimeType);
});

router.get("/:id/captions/:captionId", optionalAuth, async (req, res) => {
  await canViewVideo(req.user, String(req.params.id));
  const cap = await prisma.subtitle.findFirst({
    where: { id: String(req.params.captionId), videoId: String(req.params.id) },
  });
  if (!cap) throw new HttpError(404, "Caption track not found");
  const vtt = await ensureVtt(cap.filePath, cap.format);
  res.setHeader("Content-Type", "text/vtt; charset=utf-8");
  res.send(vtt);
});

router.get("/:id/materials/:materialId", requireAuth, async (req, res) => {
  await canViewVideo(req.user, String(req.params.id));
  const material = await prisma.material.findFirst({
    where: { id: String(req.params.materialId), videoId: String(req.params.id) },
  });
  if (!material) throw new HttpError(404, "Study material not found");
  res.setHeader("Content-Type", material.mimeType);
  res.setHeader("Content-Disposition", `attachment; filename="${path.basename(material.filePath)}"`);
  res.sendFile(material.filePath);
});

export default router;
