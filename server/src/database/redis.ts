import { Redis } from 'ioredis';
import { env } from '../config/env';

export const redis = new Redis(env.redisUrl, {
  // Fail a command quickly instead of hanging a request while Redis is unreachable
  maxRetriesPerRequest: 1,
  // Send TCP keep-alive signals, so a quiet connection isn't dropped by Upstash or the network
  keepAlive: 30_000,
  // Don't wait forever to connect: give up on an attempt after 10s and try again
  connectTimeout: 10_000,
  // Reconnect with growing pauses (0.2s, 0.4s… up to 5s) rather than hammering the server
  retryStrategy: (attempt) => Math.min(attempt * 200, 5_000),
});

// Log connection problems instead of crashing the server
redis.on('error', (err) => console.error('Redis error:', err.message));