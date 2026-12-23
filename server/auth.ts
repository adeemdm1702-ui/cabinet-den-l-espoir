import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import type { AdminAuthRecord } from '../src/types.ts';

// Ephemeral in-memory signing secret fallback (never hardcoded, never stored in client).
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

export function hashPassword(password: string): { hash: string; salt: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash, salt };
}

export function verifyPasswordHash(password: string, record: AdminAuthRecord): boolean {
  const derived = crypto.scryptSync(password, record.passwordSalt, 64);
  const stored = Buffer.from(record.passwordHash, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

export function verifyEnvPasscode(candidate: string): boolean {
  const configured = (process.env.ADMIN_PASSCODE || '').trim();
  if (!configured) return false;
  const a = Buffer.from(crypto.createHash('sha256').update(candidate).digest());
  const b = Buffer.from(crypto.createHash('sha256').update(configured).digest());
  return crypto.timingSafeEqual(a, b);
}

export function hasEnvPasscode(): boolean {
  return (process.env.ADMIN_PASSCODE || '').trim().length > 0;
}

export function createSessionToken(role: 'admin' = 'admin'): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: 'dr-ben-arabia',
      role,
      iat: Date.now(),
      exp: Date.now() + TOKEN_TTL_MS,
      nonce: crypto.randomBytes(8).toString('hex'),
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined): boolean {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  if (!payload || !sig) return false;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      exp?: number;
      role?: string;
    };
    if (!decoded.exp || Date.now() > decoded.exp) return false;
    return decoded.role === 'admin';
  } catch {
    return false;
  }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const token = match ? match[1].trim() : undefined;
  if (!verifySessionToken(token)) {
    res.status(401).json({ error: 'Authentification administrateur requise.' });
    return;
  }
  next();
}
