import type { RequestHandler } from 'express';
import { env } from '../config/env';
import { newToken } from '../utils/tokens';

const UNSAFE_METHODS = ['POST', 'PUT', 'PATCH', 'DELETE'];

// Double-submit CSRF protection:
//Another website can't read our cookie, so it can't send a matching header.
export const csrf: RequestHandler = (req, res, next) => {
  let token: string | undefined = req.cookies?.csrf;
  if (!token) {
    token = newToken();
    res.cookie('csrf', token, { sameSite: 'lax', secure: env.isProduction, path: '/' });
  }

  if (UNSAFE_METHODS.includes(req.method) && req.get('x-csrf-token') !== token) {
    res.status(403).json({ error: { code: 'CSRF_FAILED', message: 'Please refresh the page and try again.' } });
    return;
  }
  next();
};