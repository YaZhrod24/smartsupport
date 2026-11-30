import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { Utilisateur } from '../models/Utilisateur.js';

const cookieOptions = {
  httpOnly: true,
  secure: config.nodeEnv === 'production',
  sameSite: 'lax',
  maxAge: 1000 * 60 * 60 * 12,
  path: '/'
};

function setSession(res, user) {
  const safeUser = { id: user.id, name: user.name, email: user.email, role: user.role };
  const token = jwt.sign(safeUser, config.jwtSecret, { expiresIn: '12h' });
  res.cookie('smartsupport', token, cookieOptions);
  return safeUser;
}

export async function register(req, res, next) {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = req.body.password;
    if (name.length < 2 || name.length > 100) return res.status(400).json({ error: 'Le nom doit contenir entre 2 et 100 caractères.' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 190) return res.status(400).json({ error: 'Adresse e-mail invalide.' });
    if (typeof password !== 'string' || password.length < 10 || password.length > 128) return res.status(400).json({ error: 'Le mot de passe doit contenir entre 10 et 128 caractères.' });
    if (await Utilisateur.findByEmail(email)) return res.status(409).json({ error: 'Cette adresse e-mail possède déjà un compte.' });
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await Utilisateur.create({ name, email, passwordHash });
    return res.status(201).json({ user: setSession(res, user) });
  } catch (error) {
    return next(error);
  }
}

export async function login(req, res, next) {
  try {
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = req.body.password;
    const user = await Utilisateur.findByEmail(email);
    if (!user?.password_hash || typeof password !== 'string' || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ error: 'Adresse e-mail ou mot de passe incorrect.' });
    }
    return res.json({ user: setSession(res, user) });
  } catch (error) {
    return next(error);
  }
}

export function me(req, res) {
  return res.json({ user: req.user });
}

export function logout(req, res) {
  res.clearCookie('smartsupport', { httpOnly: true, secure: config.nodeEnv === 'production', sameSite: 'lax', path: '/' });
  return res.status(204).end();
}