import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { AppError } from '../utils/errors.js';

describe('Express Health & Readiness API Integration', () => {
  it('GET /api/health returns 200 OK with liveness details', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('pass');
    expect(res.body.data.service).toBe('student-spend-tracker-backend');
    expect(res.body.data.environment).toBeDefined();
    expect(res.headers['x-request-id']).toBeDefined();
  });

  it('GET /health root alias returns 200 OK', async () => {
    const res = await request(app).get('/health');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('pass');
  });

  it('GET /api root gateway returns 200 OK with API metadata', async () => {
    const res = await request(app).get('/api');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.endpoints.health).toBe('/api/health');
    expect(res.body.data.endpoints.readiness).toBe('/api/health/ready');
  });

  it('GET /api/health/ready returns 503 when MongoDB is disconnected without exposing secrets', async () => {
    const res = await request(app).get('/api/health/ready');

    // Since in unit test environment MongoDB is disconnected, readiness must return 503
    expect(res.status).toBe(503);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('SERVICE_UNAVAILABLE');
    expect(res.body.error.message).toContain('MongoDB');
    expect(res.body.data.status).toBe('fail');
    // Ensure no connection strings, passwords, or hostnames are leaked
    expect(JSON.stringify(res.body)).not.toContain('mongodb://');
    expect(JSON.stringify(res.body)).not.toContain('mongodb+srv://');
  });

  it('Returns 404 with standardized error envelope for non-existent routes', async () => {
    const res = await request(app).get('/api/non-existent-route-xyz');

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect(res.body.error.message).toContain('/api/non-existent-route-xyz');
  });

  it('Preserves provided incoming X-Request-Id header in responses', async () => {
    const customRequestId = 'test-req-trace-12345';
    const res = await request(app)
      .get('/api/health')
      .set('X-Request-Id', customRequestId);

    expect(res.status).toBe(200);
    expect(res.headers['x-request-id']).toBe(customRequestId);
  });
});
