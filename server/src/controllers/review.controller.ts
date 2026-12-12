import type { Request, Response } from 'express';
import { ReviewError, createReview, findProductReviews, listReviewsForStaff, moderateReview, reviewEligibility } from '../models/review.model';
import type { ReviewInput } from '../validators/review.validator';

// Same error shape as the rest of the API
const fail = (res: Response, status: number, code: string, message: string) =>
  res.status(status).json({ error: { code, message } });

const positiveInt = (value: unknown) => {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
};

// Public: approved reviews and the average, for the product page
export async function productReviews(req: Request, res: Response) {
  const productId = positiveInt(req.query.productId);
  const page = positiveInt(req.query.page) ?? 1;
  if (!productId) return fail(res, 400, 'BAD_PRODUCT', 'Which product?');
  const result = await findProductReviews(productId, page);
  if (!result) return fail(res, 404, 'NOT_FOUND', 'Product not found');
  res.json({ data: result });
}

// Signed in: may they write a review for this product?
export async function myReviewEligibility(req: Request, res: Response) {
  const productId = positiveInt(req.query.productId);
  if (!productId) return fail(res, 400, 'BAD_PRODUCT', 'Which product?');
  res.json({ data: await reviewEligibility(req.user!.id, productId) });
}

export async function submitReview(req: Request, res: Response) {
  try {
    await createReview(req.user!.id, req.body as ReviewInput);
    res.status(201).json({ data: { status: 'pending' } });
  } catch (err) {
    if (err instanceof ReviewError) return fail(res, err.code === 'NOT_FOUND' ? 404 : 409, err.code, err.message);
    throw err;
  }
}

// ---------- Staff ----------

export async function staffReviews(req: Request, res: Response) {
  const status = req.query.status === 'approved' || req.query.status === 'rejected' ? req.query.status : 'pending';
  res.json({ data: await listReviewsForStaff(status) });
}

export function decideReview(decision: 'approved' | 'rejected') {
  return async (req: Request, res: Response) => {
    const id = positiveInt(req.params.id);
    if (!id || !(await moderateReview(id, decision, req.user!.id))) return fail(res, 404, 'NOT_FOUND', 'Review not found');
    res.json({ data: { id, status: decision } });
  };
}
