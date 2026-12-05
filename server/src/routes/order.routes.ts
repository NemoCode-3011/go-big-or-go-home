import { Router } from "express";
import { lookupOrder } from "../controllers/order.controller";
import { rateLimit } from "../middleware/rateLimit";
import { validate } from "../middleware/validate";
import { orderLookupSchema } from "../validators/order.validator";

const router = Router();

router.post(
  "/lookup",
  rateLimit({
    name: "order-lookup",
    limit: 10,
    windowSeconds: 3600,
    key: (req) => req.ip ?? "unknown",
  }),
  validate(orderLookupSchema),
  lookupOrder,
);

export default router;
