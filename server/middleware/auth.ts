import jwt from 'jsonwebtoken';
import { Request, Response, NextFunction } from 'express';
import { User } from '../models/index.js';

export const ISSUER = 'campus-review';
export const AUDIENCE = 'campus-app';
export function requireJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32 || (secret.includes('your_super_secret') || secret.startsWith('replace-with-')) || new Set(secret).size < 12) {
    throw new Error('Configure a unique random JWT_SECRET of at least 32 characters.');
  }
  return secret;
}

export interface AuthRequest extends Request {
  user?: { id: number; role: string };
}

export const verifyToken = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const header = req.headers.authorization || '';
  if (!/^Bearer [^\s]+$/.test(header)) return res.status(401).json({ message: 'Authentication required' });
  let payload: any;
  try {
    payload = jwt.verify(header.slice(7), requireJwtSecret(), {
      algorithms: ['HS256'], issuer: ISSUER, audience: AUDIENCE
    });
    if (typeof payload !== 'object' || !/^[1-9]\d{0,9}$/.test(payload.sub || '') || typeof payload.exp !== 'number') {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
  } catch {
    return res.status(401).json({ message: 'Invalid credentials' });
  }
  try {
    const user = await User.findByPk(Number(payload.sub), { attributes: ['id','role'] });
    if (!user) return res.status(401).json({ message: 'Invalid credentials' });
    req.user = { id: user.id, role: user.role };
    next();
  } catch {
    res.status(503).json({ message: 'Account service unavailable' });
  }
};

export const authorize = (roles: string[]) => (req: AuthRequest, res: Response, next: NextFunction) => {
  if (!req.user || !roles.includes(req.user.role)) return res.status(403).json({ message: 'Unauthorized role' });
  next();
};
