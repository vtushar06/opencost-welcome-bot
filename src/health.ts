import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Logger } from 'pino';

/**
 * Tiny HTTP server exposing two endpoints for k8s/Cloud Run probes:
 *   - GET /healthz : 200 once the server is bound (process is alive).
 *   - GET /readyz  : 200 once markReady() has been called, otherwise 503.
 *
 * Bolt's Socket Mode connects to Slack over a WebSocket, so we mark readiness
 * after that connection is established (see app bootstrap). Until then, the
 * orchestrator should keep the pod out of load-balancer rotation - even though
 * there is no inbound traffic to balance, a 503 readiness gives admins a
 * meaningful signal in `kubectl get pods`.
 */
export interface HealthServer {
  listen: () => Promise<void>;
  close: () => Promise<void>;
  markReady: () => void;
  markUnready: () => void;
  isReady: () => boolean;
  /** Returns the actually-bound port (useful when listening on port 0 in tests). */
  port: () => number;
}

export interface HealthServerOptions {
  port: number;
  logger: Logger;
}

const send = (res: ServerResponse, statusCode: number, body: Record<string, unknown>): void => {
  const payload = JSON.stringify(body);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
    'Cache-Control': 'no-store',
    // Probe traffic is one-shot - don't burn a keepalive slot waiting for a
    // request the orchestrator will not send for another N seconds.
    Connection: 'close',
  });
  res.end(payload);
};

export const createHealthServer = (opts: HealthServerOptions): HealthServer => {
  const { port: configuredPort, logger } = opts;
  let ready = false;
  let server: Server | undefined;

  const handler = (req: IncomingMessage, res: ServerResponse): void => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      send(res, 405, { error: 'method-not-allowed' });
      return;
    }
    switch (req.url) {
      case '/healthz':
        send(res, 200, { status: 'ok' });
        return;
      case '/readyz':
        if (ready) {
          send(res, 200, { status: 'ready' });
        } else {
          send(res, 503, { status: 'not-ready' });
        }
        return;
      default:
        send(res, 404, { error: 'not-found' });
    }
  };

  return {
    listen: () =>
      new Promise<void>((resolve, reject) => {
        server = createServer(handler);
        server.once('error', reject);
        server.listen(configuredPort, () => {
          server?.off('error', reject);
          const addr = server?.address();
          const bound =
            typeof addr === 'object' && addr !== null ? (addr as AddressInfo).port : configuredPort;
          logger.info({ port: bound }, 'Health server listening');
          resolve();
        });
      }),
    close: () =>
      new Promise<void>((resolve, reject) => {
        if (!server) {
          resolve();
          return;
        }
        server.close((err) => (err ? reject(err) : resolve()));
      }),
    markReady: () => {
      ready = true;
      logger.info('Health server marked ready');
    },
    markUnready: () => {
      ready = false;
      logger.info('Health server marked not ready');
    },
    isReady: () => ready,
    port: () => {
      const addr = server?.address();
      if (!addr || typeof addr !== 'object') {
        throw new Error('Health server is not listening');
      }
      return (addr as AddressInfo).port;
    },
  };
};
