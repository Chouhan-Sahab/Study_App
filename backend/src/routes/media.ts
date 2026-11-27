import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { HttpError } from "../lib/httpError.js";
import { optionalAuth } from "../middleware/auth.js";
import { canViewVideo } from "../lib/visibility.js";

const router = Router();

router.get("/thumb/:videoId", optionalAuth, async (req, res) => {
  const video = await prisma.video.findUnique({ where: { id: String(req.params.videoId) } });
  if (!video?.thumbnailPath) throw new HttpError(404, "Thumbnail not found");
  if (video.status !== "PUBLISHED" || video.visibility === "PRIVATE") {
    try {
      await canViewVideo(req.user, video.id);
    } catch {
      throw new HttpError(404, "Thumbnail not found");
    }
  }
  res.sendFile(video.thumbnailPath);
});

export default router;
