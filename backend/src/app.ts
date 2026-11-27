import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { config } from "./config.js";
import authRoutes from "./routes/auth.js";
import catalogRoutes from "./routes/catalog.js";
import studentRoutes from "./routes/student.js";
import videoRoutes from "./routes/videos.js";
import adminRoutes from "./routes/admin.js";
import mediaRoutes from "./routes/media.js";
import { errorHandler, notFound } from "./middleware/error.js";

export function createApp() {
  const app = express();
  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
  app.use(
    cors({
      origin: config.frontendUrl,
      credentials: true,
    }),
  );
  app.use(cookieParser());
  app.use(express.json({ limit: "2mb" }));

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: config.nodeEnv === "test" ? 1000 : 40,
    standardHeaders: true,
    legacyHeaders: false,
  });

  app.get("/api/health", (_req, res) => res.json({ ok: true }));
  app.use("/api/auth", authLimiter, authRoutes);
  app.use("/api/catalog", catalogRoutes);
  app.use("/api/me", studentRoutes);
  app.use("/api/videos", videoRoutes);
  app.use("/api/admin", adminRoutes);
  app.use("/api/media", mediaRoutes);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
