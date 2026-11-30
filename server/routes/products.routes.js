import { Router } from 'express';
import { Produit } from '../models/Produit.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();
router.get('/', authenticate, async (_req, res, next) => {
  try {
    return res.json({ products: await Produit.list() });
  } catch (error) {
    return next(error);
  }
});
export default router;
