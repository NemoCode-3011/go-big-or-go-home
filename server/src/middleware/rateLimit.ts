import type { Request, RequestHandler } from "express";
import { redis } from "../database/redis";

type RateLimitOptions = {
  name: string; // e.g. "login"
  limit: number; // max requests…
  windowSeconds: number; // …in this many seconds
  key: (req: Request) => string; // who is being counted (IP, email, user id)
};

// Counts requests in Redis.
// EXPIRE makes the counter disappear when the window ends.
export function rateLimit({
  name,
  limit,
  windowSeconds,
  key,
}: RateLimitOptions): RequestHandler {
  return async (req, res, next) => {
    // "gbgh:" keeps this store's keys separate when the Redis database is shared with another project
    const redisKey = `gbgh:ratelimit:${name}:${key(req)}`;
    try {
      const count = await redis.incr(redisKey);
      if (count === 1) await redis.expire(redisKey, windowSeconds);

      if (count > limit) {
        const secondsLeft = await redis.ttl(redisKey);
        const retryAfter = secondsLeft > 0 ? secondsLeft : windowSeconds;
        const retryAfterMinutes = Math.max(1, Math.ceil(retryAfter / 60));
        res.set("Retry-After", String(retryAfter));
        res.status(429).json({
          error: {
            code: "RATE_LIMITED",
            message: `Too many attempts. Please try again in ${retryAfterMinutes} minute${retryAfterMinutes === 1 ? "" : "s"}.`,
          },
        });
        return;
      }
    } catch (err) {
      // If Redis is down, let the request through and log it
      console.error("Rate limiter unavailable:", err);
    }
    next();
  };
}
