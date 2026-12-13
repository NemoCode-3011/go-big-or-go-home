import type { Request, Response } from 'express';
import { checkBuild } from '../services/builder.service';
import { SuggestError, suggestSetup } from '../services/builderSuggest.service';
import type { BuildCheckInput, SuggestInput } from '../validators/builder.validator';

export async function checkSetupBuild(req: Request, res: Response) {
  res.json({ data: await checkBuild(req.body as BuildCheckInput) });
}

export async function suggestSetupBuild(req: Request, res: Response) {
  try {
    res.json({ data: await suggestSetup(req.body as SuggestInput) });
  } catch (err) {
    // All three mean "not now": the builder itself keeps working
    if (err instanceof SuggestError) return res.status(503).json({ error: { code: err.code, message: err.message } });
    throw err;
  }
}
