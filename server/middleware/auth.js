import jwt from 'jsonwebtoken';
import { config } from '../config.js';

export function authenticate(req, res, next) {
  const token = req.cookies?.smartsupport;
  if (!token) return res.status(401).json({ error: 'Veuillez vous connecter.' });
  try {
    req.user = jwt.verify(token, config.jwtSecret);
    return next();
  } catch {
    return res.status(401).json({ error: 'Session expirée. Veuillez vous reconnecter.' });
  }
}

export function requireTechnician(req, res, next) {
  if (req.user?.role !== 'technician') return res.status(403).json({ error: 'Accès réservé à l’équipe support.' });
  return next();
}

export function requireClient(req, res, next) {
  if (req.user?.role !== 'client') return res.status(403).json({ error: 'La création de tickets est réservée aux clients.' });
  return next();
}
