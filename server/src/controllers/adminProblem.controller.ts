import type { Request, Response } from 'express';
import { z } from 'zod';
import { logAdminAction } from '../models/audit.model';
import { addStaffMessage, findProblem, findProblems, resolveProblem } from '../models/problem.model';
import { sendProblemReplyEmail } from '../services/email.service';

const fail = (res: Response, status: number, code: string, message: string) =>
  res.status(status).json({ error: { code, message } });

export async function listProblems(req: Request, res: Response) {
  return res.json({ data: await findProblems(req.query.status === 'resolved' ? 'resolved' : 'open') });
}

export async function getProblem(req: Request, res: Response) {
  const id = Number(req.params.id);
  const problem = Number.isInteger(id) ? await findProblem(id) : null;
  if (!problem) return fail(res, 404, 'NOT_FOUND', 'Report not found.');
  return res.json({ data: problem });
}

const replySchema = z.object({ message: z.string().trim().min(1).max(2000) });

export async function replyAsStaff(req: Request, res: Response) {
  const id = Number(req.params.id);
  const parsed = replySchema.safeParse(req.body);
  if (!Number.isInteger(id) || !parsed.success) return fail(res, 400, 'VALIDATION_ERROR', 'Write a reply first.');
  if (!(await addStaffMessage(id, req.user!.id, parsed.data.message))) return fail(res, 404, 'NOT_FOUND', 'Report not found.');

  const problem = await findProblem(id);
  sendProblemReplyEmail(problem.email, problem.customerName, problem.orderReference, parsed.data.message)
    .catch((err) => console.error('Reply email failed', err));
  await logAdminAction({ userId: req.user!.id, action: 'problem.replied', entityType: 'problem', entityId: id });
  return res.json({ data: problem });
}

export async function markProblemResolved(req: Request, res: Response) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || !(await resolveProblem(id, req.user!.id))) return fail(res, 404, 'NOT_FOUND', 'Report not found, or already resolved.');
  await logAdminAction({ userId: req.user!.id, action: 'problem.resolved', entityType: 'problem', entityId: id });
  return res.json({ data: await findProblem(id) });
}