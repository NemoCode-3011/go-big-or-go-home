import { Router } from 'express';
import { timingSafeEqual } from 'node:crypto';
import { env } from '../config/env';
import { runJobs } from '../services/jobs.service';

const router = Router();
// POST /internal/jobs/run — called every 10 minutes by a scheduler, with the secret in a header
router.post('/jobs/run', async (req, res) => {
  const given = Buffer.from(req.get('x-job-secret') ?? '');
  const secret = Buffer.from(env.jobSecret);
  if (given.length !== secret.length || !timingSafeEqual(given, secret)) {
    res.sendStatus(401);
    return;
  }
  res.json({ data: await runJobs() });
});

export default router;