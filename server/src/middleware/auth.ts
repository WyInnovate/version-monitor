import { NextFunction, Request, Response } from 'express';
import crypto from 'crypto';
import { eq } from 'drizzle-orm';
import { db } from '../db';
import { settings } from '../db/schema';

export const AUTH_COOKIE_NAME = 'vm_auth_session';
const REMEMBER_ME_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const TOKEN_HMAC_KEY = 'version-monitor-auth';

export function getAccessPassword(): string {
  const result = db.select().from(settings).where(eq(settings.key, 'access_password')).get();
  return result?.value || '';
}

function createAuthToken(password: string): string {
  return crypto.createHmac('sha256', TOKEN_HMAC_KEY).update(password).digest('hex');
}

export function safeEqualStrings(a: string, b: string): boolean {
  const bufferA = Buffer.from(a);
  const bufferB = Buffer.from(b);
  return bufferA.length === bufferB.length && crypto.timingSafeEqual(bufferA, bufferB);
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;

  for (const part of cookieHeader.split(';')) {
    const separatorIndex = part.indexOf('=');
    if (separatorIndex === -1) continue;
    const name = part.slice(0, separatorIndex).trim();
    const rawValue = part.slice(separatorIndex + 1).trim();
    if (!name) continue;
    try {
      cookies[name] = decodeURIComponent(rawValue);
    } catch {
      cookies[name] = rawValue;
    }
  }
  return cookies;
}

function isSecureRequest(req: Request): boolean {
  if (req.secure) return true;
  const forwardedProto = req.get('x-forwarded-proto');
  return forwardedProto?.split(',')[0]?.trim().toLowerCase() === 'https';
}

export function isRequestAuthenticated(req: Request): boolean {
  const password = getAccessPassword();
  if (!password) return true;

  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[AUTH_COOKIE_NAME];
  if (!token) return false;

  return safeEqualStrings(token, createAuthToken(password));
}

export function setAuthCookie(req: Request, res: Response, password: string, remember: boolean): void {
  res.cookie(AUTH_COOKIE_NAME, createAuthToken(password), {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecureRequest(req),
    path: '/',
    ...(remember ? { maxAge: REMEMBER_ME_MAX_AGE_MS } : {}),
  });
}

export function clearAuthCookie(req: Request, res: Response): void {
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecureRequest(req),
    path: '/',
  });
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (isRequestAuthenticated(req)) {
    next();
    return;
  }
  res.status(401).json({ error: 'Unauthorized' });
}
