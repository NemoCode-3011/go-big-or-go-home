import type { Request, Response } from 'express';
import { env } from '../config/env';
import { deleteSessionByHash, extendSession, insertSession } from '../models/session.model';
import { hashToken, newToken } from '../utils/tokens';

const COOKIE_NAME = 'sid';
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

const cookieOptions = {
  httpOnly: true, 
  secure: env.isProduction,
  sameSite: 'lax' as const,
  path: '/',
  maxAge: THIRTY_DAYS_MS,
};

export function readSessionToken(req: Request): string | undefined {
  return req.cookies?.[COOKIE_NAME];
}

export async function startSession(req: Request, res: Response, userId: number) {
  const token = newToken();
  await insertSession({
    tokenHash: hashToken(token),
    userId,
    expiresAt: new Date(Date.now() + THIRTY_DAYS_MS),
    ipAddress: req.ip ?? null,
    userAgent: req.get('user-agent') ?? null,
  });
  res.cookie(COOKIE_NAME, token, cookieOptions);
}

// Sliding expiry: active users stay logged in. Runs at most about once a day per session.
export async function refreshSession(res: Response, sessionId: number, token: string) {
  await extendSession(sessionId, new Date(Date.now() + THIRTY_DAYS_MS));
  res.cookie(COOKIE_NAME, token, cookieOptions);
}

export async function endSession(req: Request, res: Response) {
  const token = readSessionToken(req);
  if (token) await deleteSessionByHash(hashToken(token));
  clearSessionCookie(res);
}

export function clearSessionCookie(res: Response) {
  res.clearCookie(COOKIE_NAME, { path: '/' });
}