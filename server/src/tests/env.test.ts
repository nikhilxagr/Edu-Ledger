import { describe, it, expect } from 'vitest';
import { envSchema, validateEnv } from '../config/env.js';

describe('Environment Configuration Validation', () => {
  it('parses valid environment variables with sensible defaults', () => {
    const rawEnv = {};
    const result = validateEnv(rawEnv);

    expect(result.NODE_ENV).toBe('development');
    expect(result.PORT).toBe(5000);
    expect(result.MONGODB_URI).toBe('mongodb://127.0.0.1:27017/student_spend_tracker');
    expect(result.CLIENT_ORIGIN).toBe('http://localhost:5173');
    expect(result.DEFAULT_HOSTEL_FEE_PAISE).toBe(260000);
  });

  it('correctly transforms string port and baseline fee into numbers', () => {
    const rawEnv = {
      PORT: '8080',
      DEFAULT_HOSTEL_FEE_PAISE: '300000',
      NODE_ENV: 'production',
      MONGODB_URI: 'mongodb+srv://user:pass@cluster0.mongodb.net/prod_db',
      CLIENT_ORIGIN: 'https://student-spend-tracker.vercel.app',
      LOG_LEVEL: 'warn',
    };

    const result = validateEnv(rawEnv);

    expect(result.PORT).toBe(8080);
    expect(result.DEFAULT_HOSTEL_FEE_PAISE).toBe(300000);
    expect(result.NODE_ENV).toBe('production');
    expect(result.LOG_LEVEL).toBe('warn');
    expect(result.CLIENT_ORIGIN).toBe('https://student-spend-tracker.vercel.app');
  });

  it('rejects invalid MongoDB URI prefixes', () => {
    const rawEnv = {
      MONGODB_URI: 'postgresql://localhost:5432/mydb',
    };

    expect(() => validateEnv(rawEnv)).toThrow();
  });

  it('rejects invalid client origin URLs', () => {
    const rawEnv = {
      CLIENT_ORIGIN: 'not-a-valid-url',
    };

    expect(() => validateEnv(rawEnv)).toThrow();
  });

  it('rejects out-of-range port numbers', () => {
    const rawEnvNegative = { PORT: '-1' };
    const rawEnvHigh = { PORT: '70000' };

    expect(() => validateEnv(rawEnvNegative)).toThrow();
    expect(() => validateEnv(rawEnvHigh)).toThrow();
  });

  it('rejects invalid LOG_LEVEL values', () => {
    const rawEnv = {
      LOG_LEVEL: 'verbose_unsupported',
    };

    expect(() => validateEnv(rawEnv)).toThrow();
  });

  it('treats empty optional admin provisioning variables as unset', () => {
    const result = validateEnv({
      SUPER_ADMIN_EMAIL: '   ',
      SUPER_ADMIN_PASSWORD: '',
    });

    expect(result.SUPER_ADMIN_EMAIL).toBeUndefined();
    expect(result.SUPER_ADMIN_PASSWORD).toBeUndefined();
  });
});
