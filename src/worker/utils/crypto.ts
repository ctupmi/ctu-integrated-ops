import { Env } from '../env';
import * as bcrypt from 'bcryptjs';
import { SignJWT, jwtVerify, JWTPayload } from 'jose';

const encoder = new TextEncoder();

export async function hashPassword(password: string): Promise<string> {
  return await bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return await bcrypt.compare(password, hash);
}

export function getJWTSecret(env: Env): Uint8Array {
  return encoder.encode(env.JWT_SECRET);
}

export async function createAccessToken(user: {
  id: string;
  username: string;
  role_id: string;
  role_name: string;
  department_id?: string;
  location_id?: string;
  permissions: string[];
}, env: Env): Promise<string> {
  const secret = getJWTSecret(env);
  return await new SignJWT({
    id: user.id,
    username: user.username,
    role_id: user.role_id,
    role_name: user.role_name,
    department_id: user.department_id,
    location_id: user.location_id,
    permissions: user.permissions,
  } as JWTPayload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('8h')
    .setSubject(user.id)
    .sign(secret);
}

export async function createRefreshToken(userId: string, env: Env): Promise<string> {
  const secret = getJWTSecret(env);
  return await new SignJWT({ id: userId })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('30d')
    .setSubject(userId)
    .sign(secret);
}

export async function verifyToken(token: string, env: Env): Promise<JWTPayload | null> {
  try {
    const secret = getJWTSecret(env);
    const { payload } = await jwtVerify(token, secret);
    return payload;
  } catch {
    return null;
  }
}

export function extractTokenFromHeader(authHeader: string | undefined): string | null {
  if (!authHeader) return null;
  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') return null;
  return parts[1];
}