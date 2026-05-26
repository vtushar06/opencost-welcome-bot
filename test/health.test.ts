import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import pino from 'pino';
import { createHealthServer, type HealthServer } from '../src/health.js';

const silentLogger = pino({ level: 'silent' });

describe('health server', () => {
  let server: HealthServer;
  let baseUrl: string;

  beforeEach(async () => {
    server = createHealthServer({ port: 0, logger: silentLogger });
    await server.listen();
    baseUrl = `http://127.0.0.1:${server.port()}`;
  });

  afterEach(async () => {
    await server.close();
  });

  it('returns 200 from /healthz', async () => {
    const res = await fetch(`${baseUrl}/healthz`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok' });
  });

  it('returns 503 from /readyz before markReady', async () => {
    const res = await fetch(`${baseUrl}/readyz`);
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ status: 'not-ready' });
  });

  it('returns 200 from /readyz after markReady', async () => {
    server.markReady();
    const res = await fetch(`${baseUrl}/readyz`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ready' });
  });

  it('returns 503 again after markUnready', async () => {
    server.markReady();
    server.markUnready();
    const res = await fetch(`${baseUrl}/readyz`);
    expect(res.status).toBe(503);
  });

  it('isReady() reflects the toggled state', () => {
    expect(server.isReady()).toBe(false);
    server.markReady();
    expect(server.isReady()).toBe(true);
    server.markUnready();
    expect(server.isReady()).toBe(false);
  });

  it('returns 404 for unknown paths', async () => {
    const res = await fetch(`${baseUrl}/anything`);
    expect(res.status).toBe(404);
  });

  it('returns 405 for non-GET methods', async () => {
    const res = await fetch(`${baseUrl}/healthz`, { method: 'POST' });
    expect(res.status).toBe(405);
  });
});
