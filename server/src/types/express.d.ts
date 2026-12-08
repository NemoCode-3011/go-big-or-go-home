import type { SessionUser } from "../models/user.model";

declare global {
  namespace Express {
    interface Request {
      user?: SessionUser;
      sessionId?: number;
    }
  }
}

export {};
