import { cookies } from 'next/headers';
import { jwtVerify, SignJWT } from 'jose';
import { z } from 'zod';

import { env } from '@/lib/env';

import { SESSION_COOKIE } from './constants';
export { SESSION_COOKIE };

const sessionPayloadSchema = z.object({
  userId: z.string().min(1),
  organizationId: z.string().min(1),
  role: z.string().min(1),
});

export type SessionPayload = z.infer<typeof sessionPayloadSchema>;

const encodedSecret = new TextEncoder().encode(env.AUTH_SECRET);
const ttlSeconds = env.AUTH_SESSION_TTL_HOURS * 60 * 60;

export async function signSession(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${env.AUTH_SESSION_TTL_HOURS}h`)
    .sign(encodedSecret);
}

export async function verifySession(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, encodedSecret, { algorithms: ['HS256'] });
    return sessionPayloadSchema.parse(payload);
  } catch {
    return null;
  }
}

export async function readSessionCookie(): Promise<SessionPayload | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySession(token);
}

export async function setSessionCookie(payload: SessionPayload): Promise<void> {
  const token = await signSession(payload);
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: ttlSeconds,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}
