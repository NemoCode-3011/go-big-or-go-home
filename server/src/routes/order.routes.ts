import { Router } from "express";
import { lookupOrder } from "../controllers/order.controller";
import { requireOrderAccess } from "../middleware/orderAccess";
import { rateLimit } from "../middleware/rateLimit";
import { validate } from "../middleware/validate";
import { orderLookupSchema } from "../validators/order.validator";
import { receiveImages } from '../controllers/adminImage.controller';
import { cancelMyOrder, listMyProblems, markSeen, replyToProblem, reportProblem } from '../controllers/orderActions.controller';
import { getMyReturns, requestReturn } from '../controllers/orderActions.controller';


const router = Router();

router.post(
  "/lookup",
  rateLimit({
    name: "order-lookup", // its own counter, separate from the newsletter's
    limit: 5,
    windowSeconds: 3600,
    key: (req) => req.ip ?? "unknown",
  }),
  validate(orderLookupSchema),
  lookupOrder,
);

// Stops someone flooding the support inbox: 15 messages per 15 minutes from one connection
const messageLimiter = rateLimit({
  name: "order-messages",
  limit: 15,
  windowSeconds: 15 * 60,
  key: (req) => req.ip ?? "unknown",
});

router.post("/:reference/cancel", requireOrderAccess, cancelMyOrder);
router.get("/:reference/problems", requireOrderAccess, listMyProblems);
router.post("/:reference/problems", messageLimiter, requireOrderAccess, reportProblem);
router.post("/:reference/problems/:problemId/messages", messageLimiter, requireOrderAccess, replyToProblem);





router.post('/:reference/problems', messageLimiter, requireOrderAccess, receiveImages, reportProblem);
router.post('/:reference/problems/:problemId/messages', messageLimiter, requireOrderAccess, receiveImages, replyToProblem);
router.post('/:reference/problems/:problemId/seen', requireOrderAccess, markSeen);



router.get('/:reference/returns', requireOrderAccess, getMyReturns);
router.post('/:reference/returns', messageLimiter, requireOrderAccess, receiveImages, requestReturn);
export default router;