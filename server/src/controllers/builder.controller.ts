import type { Request, Response } from 'express';
import { checkBuild } from '../services/builder.service';
import type { BuildCheckInput } from '../validators/builder.validator';

export async function checkSetupBuild(req: Request, res: Response) {
  res.json({ data: await checkBuild(req.body as BuildCheckInput) });
}
