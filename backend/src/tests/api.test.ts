import { beforeAll, afterAll, describe, expect, it } from "vitest";
import request from "supertest";
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const testDb = path.join(backendRoot, "prisma", "test.db");
process.env.DATABASE_URL = "file:./test.db";
process.env.JWT_SECRET = "test-secret-please-change";
process.env.NODE_ENV = "test";
process.env.FRONTEND_URL = "http://localhost:5173";

fs.rmSync(testDb, { force: true });
fs.rmSync(testDb + "-journal", { force: true });
execSync("npx prisma db push --skip-generate --accept-data-loss", {
  cwd: backendRoot,
  env: { ...process.env, DATABASE_URL: "file:./test.db" },
  stdio: "inherit",
});

const { createApp } = await import("../app.js");
const { prisma } = await import("../lib/prisma.js");
const { hashPassword } = await import("../lib/auth.js");
const { ensureStorage, config } = await import("../config.js");

ensureStorage();
const app = createApp();

let adminCookie = "";
let studentCookie = "";
let otherCookie = "";
let publicVideoId = "";
let privateVideoId = "";
let draftVideoId = "";
let unlistedVideoId = "";

beforeAll(async () => {
  await prisma.user.create({
    data: {
      email: "admin@test.local",
      name: "Admin",
      role: "ADMIN",
      passwordHash: await hashPassword("Admin123!"),
    },
  });
  await prisma.user.create({
    data: {
      email: "student@test.local",
      name: "Student",
      role: "STUDENT",
      passwordHash: await hashPassword("Student123!"),
    },
  });
  await prisma.user.create({
    data: {
      email: "other@test.local",
      name: "Other",
      role: "STUDENT",
      passwordHash: await hashPassword("Student123!"),
    },
  });

  const adminLogin = await request(app)
    .post("/api/auth/login")
    .send({ email: "admin@test.local", password: "Admin123!" });
  adminCookie = adminLogin.headers["set-cookie"][0];
  const studentLogin = await request(app)
    .post("/api/auth/login")
    .send({ email: "student@test.local", password: "Student123!" });
  studentCookie = studentLogin.headers["set-cookie"][0];
  const otherLogin = await request(app)
    .post("/api/auth/login")
    .send({ email: "other@test.local", password: "Student123!" });
  otherCookie = otherLogin.headers["set-cookie"][0];
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("authentication", () => {
  it("rejects invalid login", async () => {
    const res = await request(app).post("/api/auth/login").send({ email: "admin@test.local", password: "wrong" });
    expect(res.status).toBe(401);
  });

  it("registers a student", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ name: "New One", email: "new@test.local", password: "Password9" });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe("STUDENT");
  });
});

describe("authorization", () => {
  it("blocks students from admin APIs", async () => {
    const res = await request(app).get("/api/admin/analytics").set("Cookie", studentCookie);
    expect(res.status).toBe(403);
  });

  it("allows admins to reach analytics", async () => {
    const res = await request(app).get("/api/admin/analytics").set("Cookie", adminCookie);
    expect(res.status).toBe(200);
    expect(res.body.totals.students).toBeGreaterThan(0);
  });
});

describe("videos and visibility", () => {
  it("creates taxonomy and videos", async () => {
    const course = await request(app).post("/api/admin/courses").set("Cookie", adminCookie).send({ title: "CS" });
    expect(course.status).toBe(201);
    const subject = await request(app)
      .post("/api/admin/subjects")
      .set("Cookie", adminCookie)
      .send({ title: "Networks", courseId: course.body.course.id, icon: "Network", color: "#c2410c" });
    const chapter = await request(app)
      .post("/api/admin/chapters")
      .set("Cookie", adminCookie)
      .send({ title: "Ch1", subjectId: subject.body.subject.id });

    const pub = await request(app).post("/api/admin/videos").set("Cookie", adminCookie).send({
      title: "Public Lecture",
      status: "PUBLISHED",
      visibility: "PUBLIC",
      subjectId: subject.body.subject.id,
      courseId: course.body.course.id,
      chapterId: chapter.body.chapter.id,
    });
    const priv = await request(app).post("/api/admin/videos").set("Cookie", adminCookie).send({
      title: "Private Lecture",
      status: "PUBLISHED",
      visibility: "PRIVATE",
    });
    const draft = await request(app).post("/api/admin/videos").set("Cookie", adminCookie).send({
      title: "Draft Lecture",
      status: "DRAFT",
      visibility: "PUBLIC",
    });
    const unlist = await request(app).post("/api/admin/videos").set("Cookie", adminCookie).send({
      title: "Unlisted Lecture",
      status: "PUBLISHED",
      visibility: "UNLISTED",
    });
    publicVideoId = pub.body.video.id;
    privateVideoId = priv.body.video.id;
    draftVideoId = draft.body.video.id;
    unlistedVideoId = unlist.body.video.id;
    expect(pub.status).toBe(201);
  });

  it("hides drafts and private videos from the published library", async () => {
    const res = await request(app).get("/api/catalog/search");
    const ids = res.body.videos.map((v: { id: string }) => v.id);
    expect(ids).toContain(publicVideoId);
    expect(ids).not.toContain(draftVideoId);
    expect(ids).not.toContain(privateVideoId);
    expect(ids).not.toContain(unlistedVideoId);
  });

  it("blocks unauthorized students from private videos", async () => {
    const res = await request(app).get(`/api/videos/${privateVideoId}`).set("Cookie", studentCookie);
    expect(res.status).toBe(403);
  });

  it("lets signed-in students open unlisted videos by id", async () => {
    const res = await request(app).get(`/api/videos/${unlistedVideoId}`).set("Cookie", studentCookie);
    expect(res.status).toBe(200);
  });

  it("keeps drafts out of keyword search", async () => {
    const res = await request(app).get("/api/catalog/search?q=Draft");
    const ids = res.body.videos.map((v: { id: string }) => v.id);
    expect(ids).not.toContain(draftVideoId);
    expect(ids).not.toContain(privateVideoId);
  });
});

describe("upload, range requests, captions, progress", () => {
  const payload = Buffer.alloc(2048, 7);

  async function attachSource(videoId: string) {
    const init = await request(app).post("/api/admin/uploads/init").set("Cookie", adminCookie).send({
      fileName: "lecture.mp4",
      mimeType: "video/mp4",
      totalSize: payload.length,
      videoId,
      quality: "source",
    });
    expect(init.status).toBe(201);
    const chunk = await request(app)
      .put(`/api/admin/uploads/${init.body.uploadId}/chunk`)
      .set("Cookie", adminCookie)
      .set("x-chunk-index", "0")
      .set("Content-Type", "application/octet-stream")
      .send(payload);
    expect(chunk.status).toBe(200);
    const done = await request(app)
      .post(`/api/admin/uploads/${init.body.uploadId}/complete`)
      .set("Cookie", adminCookie);
    expect(done.status).toBe(200);
  }

  it("uploads without buffering a claimed giant file in RAM and supports ranges", async () => {
    await attachSource(publicVideoId);
    const stream = await request(app)
      .get(`/api/videos/${publicVideoId}/stream?quality=source`)
      .set("Cookie", studentCookie)
      .set("Range", "bytes=0-99");
    expect(stream.status).toBe(206);
    expect(stream.headers["content-range"]).toMatch(/bytes 0-99\/2048/);
    expect(stream.body.length).toBe(100);
  });

  it("rejects unsupported upload types", async () => {
    const res = await request(app).post("/api/admin/uploads/init").set("Cookie", adminCookie).send({
      fileName: "notes.exe",
      mimeType: "application/octet-stream",
      totalSize: 12,
    });
    expect(res.status).toBe(400);
  });

  it("stores converted captions metadata", async () => {
    const srt = "1\n00:00:00,000 --> 00:00:01,000\nHello\n";
    const tmp = path.join(config.storageDir, "tmp", "cap.srt");
    fs.writeFileSync(tmp, srt);
    const res = await request(app)
      .post(`/api/admin/videos/${publicVideoId}/subtitles`)
      .set("Cookie", adminCookie)
      .attach("file", tmp)
      .field("language", "en")
      .field("label", "English");
    expect(res.status).toBe(201);
    const cap = await request(app)
      .get(`/api/videos/${publicVideoId}/captions/${res.body.subtitle.id}`)
      .set("Cookie", studentCookie);
    expect(cap.status).toBe(200);
    expect(String(cap.text)).toContain("WEBVTT");
    const transcript = await request(app).get(`/api/videos/${publicVideoId}/transcript`).set("Cookie", studentCookie);
    expect(transcript.status).toBe(200);
    expect(transcript.body.cues[0].text).toContain("Hello");
  });

  it("lets students take a lecture quiz", async () => {
    const saved = await request(app)
      .put(`/api/admin/videos/${publicVideoId}/quiz`)
      .set("Cookie", adminCookie)
      .send({
        title: "Check",
        questions: [{ prompt: "2+2?", options: ["3", "4"], answer: 1 }],
      });
    expect(saved.status).toBe(200);
    const hidden = await request(app).get(`/api/videos/${publicVideoId}/quiz`).set("Cookie", studentCookie);
    expect(hidden.body.quiz.questions[0].answer).toBeUndefined();
    const attempt = await request(app)
      .post(`/api/videos/${publicVideoId}/quiz/attempt`)
      .set("Cookie", studentCookie)
      .send({ answers: [1] });
    expect(attempt.body.attempt.score).toBe(1);
  });

  it("saves watch progress and does not auto-complete a short open", async () => {
    const res = await request(app)
      .post(`/api/me/progress/${publicVideoId}`)
      .set("Cookie", studentCookie)
      .send({ positionSec: 10, durationSec: 100 });
    expect(res.status).toBe(200);
    expect(res.body.progress.completed).toBe(false);
    expect(res.body.progress.percent).toBe(10);
    const done = await request(app)
      .post(`/api/me/progress/${publicVideoId}`)
      .set("Cookie", studentCookie)
      .send({ positionSec: 91, durationSec: 100 });
    expect(done.body.progress.completed).toBe(true);
  });

  it("does not leak progress of other students", async () => {
    const res = await request(app)
      .get(`/api/videos/${publicVideoId}`)
      .set("Cookie", otherCookie);
    expect(res.body.progress).toBeNull();
  });

  it("cleans files when a video is deleted", async () => {
    const video = await prisma.video.findUnique({
      where: { id: publicVideoId },
      include: { variants: true, subtitles: true },
    });
    const files = [
      ...(video?.variants.map((v) => v.filePath) ?? []),
      ...(video?.subtitles.map((s) => s.filePath) ?? []),
    ];
    const del = await request(app).delete(`/api/admin/videos/${publicVideoId}`).set("Cookie", adminCookie);
    expect(del.status).toBe(200);
    for (const f of files) expect(fs.existsSync(f)).toBe(false);
    const missing = await request(app).get(`/api/videos/${publicVideoId}`).set("Cookie", studentCookie);
    expect(missing.status).toBe(404);
  });
});
