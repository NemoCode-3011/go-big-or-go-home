import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';

// invalid → 400 with a list of problems; valid → replaces req.body with the clean data.
export function validate(schema: ZodType): RequestHandler {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Some fields are invalid',
          details: result.error.issues.map((issue) => ({
            field: issue.path.join('.'),
            message: issue.message,
          })),
        },
      });
      return;
    }
    req.body = result.data;
    next(); // hand over to the next step (the controller)
  };
}