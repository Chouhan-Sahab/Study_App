import type { NextFunction, Request, Response } from "express";
import type { Role, User } from "@prisma/client";
import { getUserFromRequest } from "../lib/auth.js";
import { HttpError } from "../lib/httpError.js";

declare global {
  namespace Express {
    interface Request {
      user?: User;
    }
  }
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    req.user = (await getUserFromRequest(req)) ?? undefined;
    next();
  } catch (err) {
    next(err);
  }
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const user = await getUserFromRequest(req);
    if (!user) throw new HttpError(401, "Authentication required");
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(new HttpError(401, "Authentication required"));
    if (!roles.includes(req.user.role)) {
      return next(new HttpError(403, "You do not have permission to perform this action"));
    }
    next();
  };
}
