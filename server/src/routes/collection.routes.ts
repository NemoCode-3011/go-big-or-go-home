import { Router } from 'express';
import { getCollectionPage } from '../controllers/collection.controller';

const router = Router();
router.get('/:slug', getCollectionPage);
export default router;