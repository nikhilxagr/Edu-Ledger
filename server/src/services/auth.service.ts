import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import { Response } from 'express';
import { env } from '../config/env.js';
import { AuthTokenPayload } from '../types/index.js';
import { logger } from '../utils/logger.js';

export const hashPassword = async (plainPassword: string): Promise<string> => {
  return argon2.hash(plainPassword, {
    type: argon2.argon2id,
    memoryCost: 65536, // 64 MB
    timeCost: 3,
    parallelism: 4,
  });
};

export const verifyPassword = async (
  hash: string,
  plainPassword: string
): Promise<boolean> => {
  try {
    return await argon2.verify(hash, plainPassword);
  } catch (error: any) {
    logger.error('Error during password verification', { error: error.message });
    return false;
  }
};

export const generateAuthToken = (payload: AuthTokenPayload): string => {
  return jwt.sign(
    {
      userId: payload.userId,
      email: payload.email,
      role: payload.role,
      ...(payload.memberId ? { memberId: payload.memberId } : {}),
      tokenVersion: payload.tokenVersion ?? 0,
    },
    env.JWT_SECRET,
    {
      expiresIn: env.JWT_EXPIRES_IN as any,
    }
  );
};

export const verifyAuthToken = (token: string): AuthTokenPayload | null => {
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as AuthTokenPayload;
    return decoded;
  } catch (error) {
    return null;
  }
};

export const setAuthCookie = (res: Response, token: string): void => {
  const isProd = env.NODE_ENV === 'production';
  res.cookie(env.COOKIE_NAME, token, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days in ms
    path: '/',
  });
};

export const clearAuthCookie = (res: Response): void => {
  const isProd = env.NODE_ENV === 'production';
  res.clearCookie(env.COOKIE_NAME, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/',
  });
};
