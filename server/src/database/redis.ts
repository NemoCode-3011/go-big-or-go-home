import { Redis } from 'ioredis';
import { env } from '../config/env';

export const redis = new Redis(env.redisUrl, { maxRetriesPerRequest: 1 });

// Log connection problems instead of crashing the server
redis.on('error', (err) => console.error('Redis error:', err.message));