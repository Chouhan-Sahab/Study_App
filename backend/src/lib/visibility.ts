import type { User, Video } from "@prisma/client";
import { prisma } from "./prisma.js";
import { HttpError } from "./httpError.js";

export function isPublishedNow(video: Pick<Video, "status" | "scheduledAt">) {
  if (video.status !== "PUBLISHED") return false;
  if (video.scheduledAt && video.scheduledAt.getTime() > Date.now()) return false;
  return true;
}

export async function canViewVideo(user: User | undefined, videoId: string) {
  const video = await prisma.video.findUnique({
    where: { id: videoId },
    include: { accessList: true, variants: true, subtitles: true, materials: true },
  });
  if (!video) throw new HttpError(404, "Video not found");
  if (user?.role === "ADMIN") return video;

  const published = isPublishedNow(video);
  if (!published) throw new HttpError(404, "Video not found");

  if (video.visibility === "PUBLIC") return video;
  if (video.visibility === "UNLISTED") {
    if (!user) throw new HttpError(401, "Sign in to watch this lecture");
    return video;
  }
  if (!user) throw new HttpError(401, "Authentication required");
  const allowed = video.accessList.some((a) => a.userId === user.id);
  if (!allowed) throw new HttpError(403, "This lecture is private");
  return video;
}

export function studentLibraryWhere() {
  return {
    AND: [
      { status: "PUBLISHED" as const },
      { visibility: "PUBLIC" as const },
      { OR: [{ scheduledAt: null }, { scheduledAt: { lte: new Date() } }] },
    ],
  };
}
