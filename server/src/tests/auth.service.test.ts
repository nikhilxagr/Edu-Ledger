import { describe, it, expect } from 'vitest';
import {
  hashPassword,
  verifyPassword,
  generateAuthToken,
  verifyAuthToken,
} from '../services/auth.service.js';

describe('Auth Service & Cryptography', () => {
  describe('Argon2id Password Hashing', () => {
    it('hashes passwords using Argon2id with high entropy', async () => {
      const password = 'StrongPassword123!';
      const hash = await hashPassword(password);

      expect(hash).toBeDefined();
      expect(hash).toContain('$argon2id$');
      expect(hash).not.toBe(password);
    });

    it('successfully verifies correct password against hash', async () => {
      const password = 'CorrectHorseBatteryStaple99#';
      const hash = await hashPassword(password);

      const isValid = await verifyPassword(hash, password);
      expect(isValid).toBe(true);
    });

    it('rejects incorrect password against hash', async () => {
      const password = 'RealPassword123!';
      const hash = await hashPassword(password);

      const isValid = await verifyPassword(hash, 'WrongPassword123!');
      expect(isValid).toBe(false);
    });
  });

  describe('JWT Token Lifecycle', () => {
    it('generates a valid signed JWT containing user credentials', () => {
      const payload = {
        userId: '6711fe981234567890abcdef',
        email: 'student@college.edu',
        role: 'public_user' as const,
      };

      const token = generateAuthToken(payload);
      expect(typeof token).toBe('string');
      expect(token.split('.')).toHaveLength(3);

      const verified = verifyAuthToken(token);
      expect(verified).not.toBeNull();
      expect(verified?.userId).toBe(payload.userId);
      expect(verified?.email).toBe(payload.email);
      expect(verified?.role).toBe('public_user');
    });

    it('returns null for an invalid or tampered token', () => {
      const tampered = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.tamperedpayload.invalidsignature';
      const verified = verifyAuthToken(tampered);
      expect(verified).toBeNull();
    });

    it('returns null for an empty or malformed token string', () => {
      expect(verifyAuthToken('')).toBeNull();
      expect(verifyAuthToken('not-a-token')).toBeNull();
    });
  });
});
