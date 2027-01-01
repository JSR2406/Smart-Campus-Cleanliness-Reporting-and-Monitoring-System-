import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Request, Response } from 'express';
import { User } from '../models/index.js';
import { AuthRequest, requireJwtSecret, ISSUER, AUDIENCE } from '../middleware/auth.js';

const publicUser = (user: User) => ({ id: user.id, name: user.name, email: user.email, role: user.role });
const sign = (user: User) => jwt.sign({}, requireJwtSecret(), {
  algorithm: 'HS256', subject: String(user.id), expiresIn: '30m', issuer: ISSUER, audience: AUDIENCE
});
const validEmail = (email: unknown): email is string => typeof email === 'string' &&
  email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
const validPassword = (value: unknown): value is string => typeof value === 'string' &&
  value.length >= 12 && Buffer.byteLength(value, 'utf8') <= 72;

export const register = async (req: Request, res: Response) => {
  const body = req.body || {};
  const { name, email, password } = body;
  if (Object.keys(body).some(k => !['name','email','password'].includes(k)) ||
      typeof name !== 'string' || !name.trim() || name.length > 100 || !validEmail(email) || !validPassword(password)) {
    return res.status(422).json({ message: 'Provide a valid name, email and password (12–72 bytes). Public registration is student-only.' });
  }
  try {
    const normalizedEmail = email.trim().toLowerCase();
    if (await User.findOne({ where: { email: normalizedEmail } })) return res.status(409).json({ message: 'Account already exists' });
    const user = await User.create({ name: name.trim(), email: normalizedEmail, password: await bcrypt.hash(password, 12), role: 'student' });
    res.status(201).json({ token: sign(user), user: publicUser(user) });
  } catch (error: any) {
    res.status(error?.name === 'SequelizeUniqueConstraintError' ? 409 : 503).json({ message: 'Account unavailable or already exists' });
  }
};

export const login = async (req: Request, res: Response) => {
  const { email, password } = req.body || {};
  if (!validEmail(email) || typeof password !== 'string' || !password || Buffer.byteLength(password, 'utf8') > 72) {
    return res.status(401).json({ message: 'Invalid credentials' });
  }
  try {
    const user = await User.findOne({ where: { email: email.trim().toLowerCase() } });
    if (!user || !await bcrypt.compare(password, user.password)) return res.status(401).json({ message: 'Invalid credentials' });
    res.json({ token: sign(user), user: publicUser(user) });
  } catch {
    res.status(503).json({ message: 'Authentication service unavailable' });
  }
};

export const me = async (req: AuthRequest, res: Response) => {
  try {
    const user = await User.findByPk(req.user!.id);
    if (!user) return res.status(401).json({ message: 'Invalid credentials' });
    res.json(publicUser(user));
  } catch { res.status(503).json({ message: 'Profile unavailable' }); }
};
