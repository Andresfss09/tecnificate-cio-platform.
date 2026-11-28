import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { config } from './config.js';
import { userByEmail } from './store.js';

export async function login(email, password) {
  const u = await userByEmail(String(email).trim());
  if (!u || !bcrypt.compareSync(String(password), u.password_hash)) return null;
  const user = { id: u.id, email: u.email, name: u.name, role: u.role };
  const token = jwt.sign(user, config.jwtSecret, { expiresIn: '12h' });
  return { token, user };
}

export function verifyToken(token) {
  try {
    return jwt.verify(String(token || ''), config.jwtSecret);
  } catch {
    return null;
  }
}

export function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const user = verifyToken(header.startsWith('Bearer ') ? header.slice(7) : null);
  if (!user) return res.status(401).json({ error: 'Sesión no válida o expirada' });
  req.user = user;
  next();
}

export const requireRole =
  (...roles) =>
  (req, res, next) =>
    roles.includes(req.user?.role)
      ? next()
      : res.status(403).json({ error: 'Su rol no tiene permisos para esta acción' });
