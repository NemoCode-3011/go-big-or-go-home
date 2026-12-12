import {
  Router,
  type NextFunction,
  type Request,
  type Response,
} from "express";
import { requireAuth } from "../middleware/auth";
import { requirePermission } from "../middleware/permissions";
import { getAdminMe, getOverview } from "../controllers/admin.controller";
import { decideReview, staffReviews } from "../controllers/review.controller";
import {
  acceptInvite,
  addStaff,
  cancelInvite,
  changeRole,
  listTeam,
  previewInvite,
  signupFromInvite,
} from "../controllers/team.controller";
import {
  getOrder,
  listOrders,
  orderStep,
} from "../controllers/adminOrder.controller";
import { createProduct, getProduct, getProductFormMeta, listProducts, updateProduct, removeProduct} from '../controllers/adminProduct.controller';
import { setProductStatus } from "../controllers/adminProduct.controller";
import { listProductImages, receiveImages, removeProductImage, reorderProductImages, updateImageAlt, uploadImages } from '../controllers/adminImage.controller';
import { adjustVariantStock, getStockHistory, listInventory, updateThreshold } from '../controllers/adminInventory.controller';
import { createDiscount, editDiscount, getDiscount, listDiscounts, toggleDiscount } from '../controllers/adminDiscount.controller';
import {
  createCampaign, editCampaign, getCampaign, getCampaignFormMeta, listCampaigns,
  removeCampaignImage, toggleCampaign, uploadCampaignImage,
} from '../controllers/adminCampaign.controller';
import {
  addCollectionProduct, createCollection, editCollection, getCollection, listCollections,
  removeCollection, removeCollectionProduct, reorderCollectionProducts,
} from '../controllers/adminCollection.controller';

import { exportSubscribers, listSubscribers, removeSubscriber, unsubscribeSubscriber } from '../controllers/adminNewsletter.controller';
import {
  checkRefund, createOrderRefund, getOrderRefunds, listPaymentIssues, listRefunds, listRefundsNeeded, resolveIssue,
} from '../controllers/adminPayment.controller';
import { getProblem, listProblems, markProblemResolved, replyAsStaff } from '../controllers/adminProblem.controller';
import { getBadges } from "../controllers/admin.controller";
import { approveReturn, declineReturn, getReturn, listReturns, receiveReturn, refundReturn, rejectReturn } from '../controllers/adminReturn.controller';

const router = Router();

const inviteLimit = 10;
const inviteWindowMs = 15 * 60_000;
const inviteRequests = new Map<string, { count: number; resetAt: number }>();

const inviteLimiter = (req: Request, res: Response, next: NextFunction) => {
  const now = Date.now();
  const key = req.ip || req.socket.remoteAddress || "unknown";
  let entry = inviteRequests.get(key);

  if (!entry || now >= entry.resetAt) {
    entry = { count: 0, resetAt: now + inviteWindowMs };
    inviteRequests.set(key, entry);
  }

  entry.count += 1;
  if (entry.count > inviteLimit) {
    res
      .status(429)
      .json({ message: "Too many requests. Please try again later." });
    return;
  }

  next();
};

router.get("/invites/preview", inviteLimiter, previewInvite);
router.post("/invites/signup", inviteLimiter, signupFromInvite);

router.use(requireAuth); 

router.get("/orders", requirePermission("orders.view"), listOrders);
router.get("/orders/:reference", requirePermission("orders.view"), getOrder);
router.post(
  "/orders/:reference/ship",
  requirePermission("orders.write"),
  orderStep("ship"),
);
router.post(
  "/orders/:reference/deliver",
  requirePermission("orders.write"),
  orderStep("deliver"),
);
router.post(
  "/orders/:reference/cancel",
  requirePermission("orders.write"),
  orderStep("cancel"),
);


router.post("/invites/accept", acceptInvite);
router.get("/me", requirePermission("overview.view"), getAdminMe);
router.get("/overview", requirePermission("overview.view"), getOverview);

router.get("/team", requirePermission("team.manage"), listTeam);
router.post("/team", requirePermission("team.manage"), addStaff);
router.patch("/team/:userId", requirePermission("team.manage"), changeRole);
router.delete(
  "/team/invites/:inviteId",
  requirePermission("team.manage"),
  cancelInvite,
);

// admin product routes
router.get('/products', requirePermission('products.view'), listProducts);
router.get('/products/meta', requirePermission('products.view'), getProductFormMeta); // must stay above /products/:id
router.get('/products/:id', requirePermission('products.view'), getProduct);
router.post('/products', requirePermission('products.write'), createProduct);
router.put('/products/:id', requirePermission('products.write'), updateProduct);
router.delete('/products/:id', requirePermission('products.write'), removeProduct);
router.patch('/products/:id/status', requirePermission('products.write'), setProductStatus);

// admin upload product image routes
router.get('/products/:id/images', requirePermission('products.view'), listProductImages);
router.post('/products/:id/images', requirePermission('products.write'), receiveImages, uploadImages);
router.put('/products/:id/images/order', requirePermission('products.write'), reorderProductImages);
router.patch('/products/:id/images/:imageId', requirePermission('products.write'), updateImageAlt);
router.delete('/products/:id/images/:imageId', requirePermission('products.write'), removeProductImage);

// admin inventory routes
router.get('/inventory', requirePermission('inventory.write'), listInventory);
router.get('/inventory/:variantId/history', requirePermission('inventory.write'), getStockHistory);
router.post('/inventory/:variantId/adjust', requirePermission('inventory.write'), adjustVariantStock);
router.patch('/inventory/:variantId/threshold', requirePermission('inventory.write'), updateThreshold);

// discount routes
router.get('/discounts', requirePermission('promotions.write'), listDiscounts);
router.get('/discounts/:id', requirePermission('promotions.write'), getDiscount);
router.post('/discounts', requirePermission('promotions.write'), createDiscount);
router.put('/discounts/:id', requirePermission('promotions.write'), editDiscount);
router.patch('/discounts/:id/active', requirePermission('promotions.write'), toggleDiscount);


// campaign routes
router.get('/campaigns', requirePermission('campaigns.write'), listCampaigns);
router.get('/campaigns/meta', requirePermission('campaigns.write'), getCampaignFormMeta); // above /:id
router.get('/campaigns/:id', requirePermission('campaigns.write'), getCampaign);
router.post('/campaigns', requirePermission('campaigns.write'), createCampaign);
router.put('/campaigns/:id', requirePermission('campaigns.write'), editCampaign);
router.patch('/campaigns/:id/active', requirePermission('campaigns.write'), toggleCampaign);
router.post('/campaigns/:id/image', requirePermission('campaigns.write'), receiveImages, uploadCampaignImage);
router.delete('/campaigns/:id/image', requirePermission('campaigns.write'), removeCampaignImage);

// collections in admin routes
router.get('/collections', requirePermission('campaigns.write'), listCollections);
router.post('/collections', requirePermission('campaigns.write'), createCollection);
router.get('/collections/:id', requirePermission('campaigns.write'), getCollection);
router.put('/collections/:id', requirePermission('campaigns.write'), editCollection);
router.delete('/collections/:id', requirePermission('campaigns.write'), removeCollection);
router.post('/collections/:id/products', requirePermission('campaigns.write'), addCollectionProduct);
router.put('/collections/:id/products/order', requirePermission('campaigns.write'), reorderCollectionProducts);
router.delete('/collections/:id/products/:productId', requirePermission('campaigns.write'), removeCollectionProduct);


// news letter routes

router.get('/newsletter', requirePermission('newsletter.view'), listSubscribers);
router.get('/newsletter/export.csv', requirePermission('newsletter.view'), exportSubscribers);
router.post('/newsletter/:id/unsubscribe', requirePermission('newsletter.view'), unsubscribeSubscriber);
router.delete('/newsletter/:id', requirePermission('newsletter.view'), removeSubscriber);


// admin payment route

router.get('/payments/issues', requirePermission('payments.view'), listPaymentIssues);
router.post('/payments/issues/:id/resolve', requirePermission('payments.write'), resolveIssue);
router.get('/payments/refunds-needed', requirePermission('payments.view'), listRefundsNeeded);
router.get('/payments/refunds', requirePermission('payments.view'), listRefunds);
router.get('/orders/:reference/refunds', requirePermission('payments.view'), getOrderRefunds);
router.post('/orders/:reference/refunds', requirePermission('payments.write'), createOrderRefund);
router.post('/refunds/:reference/sync', requirePermission('payments.write'), checkRefund);

//  report problem route

router.get('/problems', requirePermission('orders.view'), listProblems);
router.get('/problems/:id', requirePermission('orders.view'), getProblem);
router.post('/problems/:id/reply', requirePermission('orders.write'), replyAsStaff);
router.post('/problems/:id/resolve', requirePermission('orders.write'), markProblemResolved);


router.get('/badges', requirePermission('overview.view'), getBadges);



router.get('/returns', requirePermission('orders.view'), listReturns);
router.get('/returns/:id', requirePermission('orders.view'), getReturn);
router.post('/returns/:id/approve', requirePermission('orders.write'), approveReturn);
router.post('/returns/:id/reject', requirePermission('orders.write'), rejectReturn);
router.post('/returns/:id/receive', requirePermission('orders.write'), receiveReturn);
router.post('/returns/:id/decline', requirePermission('orders.write'), declineReturn);
router.post('/returns/:id/refund', requirePermission('payments.write'), refundReturn);

router.get('/reviews', requirePermission('reviews.moderate'), staffReviews);
router.post('/reviews/:id/approve', requirePermission('reviews.moderate'), decideReview('approved'));
router.post('/reviews/:id/reject', requirePermission('reviews.moderate'), decideReview('rejected'));

export default router;
