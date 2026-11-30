import { Router } from 'express';
import { create, detail, list, remove, removeMessage, reply, updateStatus } from '../controllers/TicketController.js';
import { createDraft } from '../controllers/IaController.js';
import { authenticate, requireClient, requireTechnician } from '../middleware/auth.js';
import rateLimit from 'express-rate-limit';

const router = Router();
const aiLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 10, standardHeaders: 'draft-7', legacyHeaders: false });
router.use(authenticate);
router.get('/', list);
router.post('/', requireClient, create);
router.get('/:id', detail);
router.delete('/:id', requireTechnician, remove);
router.post('/:id/messages', reply);
router.delete('/:id/messages/:messageId', requireTechnician, removeMessage);
router.post('/:id/draft', requireTechnician, aiLimiter, createDraft);
router.patch('/:id/status', requireTechnician, updateStatus);
export default router;