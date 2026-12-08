import { Router } from 'express';
import { getLiveCampaign } from '../controllers/campaign.controller';

const router = Router();
router.get('/live', getLiveCampaign);
export default router;