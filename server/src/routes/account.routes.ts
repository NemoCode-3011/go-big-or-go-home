import { Router } from 'express';
import { changePassword, deleteAccount, saveProfile } from '../controllers/account.controller';
import {
  addAddress,
  editAddress,
  getAddresses,
  makeDefaultAddress,
  removeAddress,
} from '../controllers/address.controller';
import { requireAuth } from '../middleware/auth';
import { rateLimit } from '../middleware/rateLimit';
import { validate } from '../middleware/validate';
import {
  addressSchema,
  changePasswordSchema,
  deleteAccountSchema,
  profileSchema,
} from '../validators/account.validator';
import { getMyOrder, listMyOrders } from '../controllers/order.controller';
import { myNotifications } from '../controllers/orderActions.controller';
const router = Router();

router.use(requireAuth); // every route below needs a signed-in user

const passwordLimit = rateLimit({ name: 'password', limit: 5, windowSeconds: 900, key: (req) => String(req.user!.id) });

router.patch('/profile', validate(profileSchema), saveProfile);
router.post('/password', passwordLimit, validate(changePasswordSchema), changePassword);
router.post('/delete', passwordLimit, validate(deleteAccountSchema), deleteAccount);

router.get('/addresses', getAddresses);
router.post('/addresses', validate(addressSchema), addAddress);
router.put('/addresses/:id', validate(addressSchema), editAddress);
router.post('/addresses/:id/default', makeDefaultAddress);
router.delete('/addresses/:id', removeAddress);

router.get('/orders', listMyOrders);
router.get('/orders/:reference', getMyOrder);



router.get('/notifications', requireAuth, myNotifications);

export default router;