import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const prisma = new PrismaClient();

const subjects = [
  { title: "Data Structures and Algorithms (DS&A)", icon: "Binary", color: "#2563eb", description: "Arrays, trees, graphs, hashing, and algorithmic patterns." },
  { title: "Operating Systems", icon: "Cpu", color: "#7c3aed", description: "Processes, memory, scheduling, and concurrency." },
  { title: "Database Management Systems", icon: "Database", color: "#0f766e", description: "Relational design, SQL, transactions, and indexing." },
  { title: "Computer Networks", icon: "Network", color: "#c2410c", description: "Layered models, routing, TCP/IP, and application protocols." },
  { title: "Computer Organization and Architecture", icon: "Microchip", color: "#be185d", description: "ISA, pipelining, memory hierarchy, and I/O." },
  { title: "Theory of Computation", icon: "Infinity", color: "#4338ca", description: "Automata, grammars, computability, and complexity." },
  { title: "Design and Analysis of Algorithms", icon: "GitBranch", color: "#0369a1", description: "Divide and conquer, DP, greedy methods, and proofs." },
  { title: "Discrete Mathematics", icon: "Sigma", color: "#15803d", description: "Logic, sets, combinatorics, and graph theory." },
  { title: "Machine Learning", icon: "Brain", color: "#a21caf", description: "Supervised learning, evaluation, and model families." },
  { title: "Artificial Intelligence", icon: "Sparkles", color: "#b45309", description: "Search, knowledge representation, and intelligent agents." },
  { title: "Web Development", icon: "Globe", color: "#1d4ed8", description: "HTML, CSS, JavaScript, APIs, and full-stack patterns." },
  { title: "Programming in C++", icon: "Code", color: "#0e7490", description: "Language fundamentals, STL, and problem-solving." },
];

async function main() {
  const adminEmail = process.env.ADMIN_SEED_EMAIL ?? "admin@study.local";
  const studentEmail = process.env.STUDENT_SEED_EMAIL ?? "student@study.local";
  const adminPass = process.env.ADMIN_SEED_PASSWORD ?? "Admin123!";
  const studentPass = process.env.STUDENT_SEED_PASSWORD ?? "Student123!";

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      name: "Platform Admin",
      role: "ADMIN",
      passwordHash: await bcrypt.hash(adminPass, 12),
    },
  });

  await prisma.user.upsert({
    where: { email: studentEmail },
    update: {},
    create: {
      email: studentEmail,
      name: "Demo Student",
      role: "STUDENT",
      passwordHash: await bcrypt.hash(studentPass, 12),
    },
  });

  const course = await prisma.course.upsert({
    where: { slug: "cs-core" },
    update: {},
    create: {
      title: "Computer Science Core",
      slug: "cs-core",
      description: "Foundational undergraduate computer science track.",
      instructor: "Study Platform Faculty",
    },
  });

  for (const s of subjects) {
    const slug = s.title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const subject = await prisma.subject.upsert({
      where: { slug },
      update: { courseId: course.id },
      create: { ...s, slug, courseId: course.id },
    });
    const existing = await prisma.chapter.findFirst({ where: { subjectId: subject.id, title: "Getting Started" } });
    if (!existing) {
      const chapter = await prisma.chapter.create({
        data: {
          title: "Getting Started",
          order: 1,
          subjectId: subject.id,
          description: "Introductory lectures for this subject.",
        },
      });
      await prisma.topic.create({
        data: { title: "Overview", order: 1, chapterId: chapter.id },
      });
    }
  }

  const existingAnnouncement = await prisma.announcement.findFirst({
    where: { title: "Welcome to Study Platform" },
  });
  if (!existingAnnouncement) {
    await prisma.announcement.create({
      data: {
        title: "Welcome to Study Platform",
        body: "Upload lectures from the admin dashboard. Students can browse published public lectures, resume playback, and track progress.",
        authorId: admin.id,
      },
    });
  }

  const dsa = await prisma.subject.findFirst({
    where: { slug: { contains: "data-structures" } },
    include: { chapters: { include: { topics: true }, orderBy: { order: "asc" } } },
  });
  if (dsa?.chapters[0]) {
    await seedSampleLecture(admin.id, dsa.id, dsa.courseId, dsa.chapters[0].id, dsa.chapters[0].topics[0]?.id);
  }

  console.log("Seed complete");
  console.log(`Admin: ${adminEmail} / ${adminPass}`);
  console.log(`Student: ${studentEmail} / ${studentPass}`);
}

async function seedSampleLecture(
  adminId: string,
  subjectId: string,
  courseId: string | null,
  chapterId: string,
  topicId?: string,
) {
  const existing = await prisma.video.findFirst({ where: { title: "Sample: Welcome lecture" } });
  if (existing) return;
  const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const videoDir = path.join(backendRoot, "storage", "videos");
  fs.mkdirSync(videoDir, { recursive: true });
  const filePath = path.join(videoDir, "sample-welcome.mp4");
  try {
    execFileSync(
      "ffmpeg",
      [
        "-y",
        "-f",
        "lavfi",
        "-i",
        "testsrc=duration=8:size=640x360:rate=24",
        "-f",
        "lavfi",
        "-i",
        "sine=frequency=440:duration=8",
        "-shortest",
        "-pix_fmt",
        "yuv420p",
        "-c:v",
        "libx264",
        "-c:a",
        "aac",
        filePath,
      ],
      { stdio: "ignore" },
    );
  } catch {
    console.log("ffmpeg not available; skipping playable sample lecture file");
    return;
  }
  const video = await prisma.video.create({
    data: {
      title: "Sample: Welcome lecture",
      description: "A short generated test video so you can try playback, seeking, speed, and progress tracking.",
      instructor: "Study Platform Faculty",
      tags: "welcome,sample",
      keywords: "intro getting started",
      visibility: "PUBLIC",
      status: "PUBLISHED",
      publishedAt: new Date(),
      durationSec: 8,
      uploadedById: adminId,
      subjectId,
      courseId,
      chapterId,
      topicId: topicId ?? null,
    },
  });
  const stat = fs.statSync(filePath);
  await prisma.videoVariant.create({
    data: {
      videoId: video.id,
      quality: "source",
      mimeType: "video/mp4",
      filePath,
      fileSize: stat.size,
      isSource: true,
      width: 640,
      height: 360,
    },
  });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
