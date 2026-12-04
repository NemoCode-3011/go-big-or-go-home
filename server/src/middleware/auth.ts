import type { RequestHandler } from 'express';
import { findSessionUser } from '../models/session.model';
import { clearSessionCookie, readSessionToken, refreshSession } from '../services/session.service';
import { hashToken } from '../utils/tokens';

// Runs on every request: if a valid session cookie is present, attach req.user.
export const loadUser: RequestHandler = async (req, res, next) => {
  const token = readSessionToken(req);
  if (!token) return next();

  const session = await findSessionUser(hashToken(token));
  if (!session) {
    clearSessionCookie(res); // expired or revoked: tidy up the browser
    return next();
  }

  const { sessionId, needsRefresh, ...user } = session;
  if (needsRefresh) await refreshSession(res, sessionId, token);

  req.user = user;
  req.sessionId = sessionId;
  next();
};

export const requireAuth: RequestHandler = (req, res, next) => {
  if (!req.user) {
    res.status(401).json({ error: { code: 'UNAUTHENTICATED', message: 'Please sign in to continue.' } });
    return;
  }
  next();
};