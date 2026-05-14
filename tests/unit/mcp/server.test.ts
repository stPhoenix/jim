import { afterEach, describe, expect, it, vi } from 'vitest';
import * as nodeHttp from 'node:http';
import { JimMcpServer, MCP_BIND_HOST, type JimMcpServerOptions } from '@/mcp/server';
import { Logger } from '@/logging/logger';
import type { LogSink } from '@/logging/types';

class MemorySink implements LogSink {
  readonly lines: string[] = [];
  async write(line: string): Promise<void> {
    this.lines.push(line);
  }
}

class StubMcpServer {
  connect = vi.fn(async () => undefined);
  close = vi.fn(async () => undefined);
  registerTool = vi.fn();
  registerPrompt = vi.fn();
}

class StubTransport {
  handleRequest = vi.fn(
    async (_req: unknown, res: { statusCode: number; end: (b?: string) => void }) => {
      res.statusCode = 200;
      res.end('{"ok":true}');
    },
  );
  close = vi.fn(async () => undefined);
}

function makeServerHooks() {
  return {
    sdk: {
      loadMcp: async () =>
        ({
          McpServer: StubMcpServer,
        }) as unknown as typeof import('@modelcontextprotocol/sdk/server/mcp.js'),
      loadTransport: async () =>
        ({
          StreamableHTTPServerTransport: StubTransport,
        }) as unknown as typeof import('@modelcontextprotocol/sdk/server/streamableHttp.js'),
    },
    http: {
      load: async () => nodeHttp,
    },
  };
}

function makeServer(overrides: Partial<JimMcpServerOptions> = {}) {
  const sink = new MemorySink();
  const logger = new Logger({ sink, minLevel: 'debug' });
  const notice = vi.fn();
  const hooks = makeServerHooks();
  const server = new JimMcpServer({
    logger,
    serverInfo: { name: 'jim', version: '0.1.0' },
    notice,
    drainGraceMs: 1000,
    sdk: hooks.sdk,
    http: hooks.http,
    ...overrides,
  });
  return { server, sink, notice };
}

const TOKEN = '550e8400-e29b-41d4-a716-446655440000';

async function findFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = nodeHttp.createServer();
    probe.on('error', reject);
    probe.listen(0, MCP_BIND_HOST, () => {
      const addr = probe.address();
      if (typeof addr === 'object' && addr) {
        const port = addr.port;
        probe.close(() => resolve(port));
      } else {
        probe.close(() => reject(new Error('no address')));
      }
    });
  });
}

describe('JimMcpServer lifecycle', () => {
  let occupier: nodeHttp.Server | null = null;
  let server: JimMcpServer | null = null;

  afterEach(async () => {
    if (server) {
      await server.stop();
      server = null;
    }
    if (occupier) {
      await new Promise<void>((resolve) => occupier!.close(() => resolve()));
      occupier = null;
    }
  });

  it('start binds to 127.0.0.1 on the requested port (override mode)', async () => {
    const port = await findFreePort();
    const out = makeServer();
    server = out.server;
    const result = await server.onEnable({ requestedPort: port, token: TOKEN, mode: 'override' });
    expect(result).toEqual({ kind: 'ok', port });
    expect(server.isRunning()).toBe(true);
    expect(server.port()).toBe(port);
    expect(out.sink.lines.join('\n')).toContain('mcp.server.start');
  });

  it('override mode fails fast on EADDRINUSE without retry', async () => {
    const port = await findFreePort();
    occupier = nodeHttp.createServer();
    await new Promise<void>((resolve) => occupier!.listen(port, MCP_BIND_HOST, resolve));
    const out = makeServer();
    server = out.server;
    const result = await server.onEnable({ requestedPort: port, token: TOKEN, mode: 'override' });
    expect(result.kind).toBe('error');
    if (result.kind === 'error') expect(result.message).toContain('EADDRINUSE');
    expect(server.isRunning()).toBe(false);
    expect(out.notice).not.toHaveBeenCalled();
  });

  it('random mode retries up to 4 ports on EADDRINUSE', async () => {
    const port = await findFreePort();
    occupier = nodeHttp.createServer();
    await new Promise<void>((resolve) => occupier!.listen(port, MCP_BIND_HOST, resolve));
    const out = makeServer();
    server = out.server;
    const result = await server.onEnable({ requestedPort: port, token: TOKEN, mode: 'random' });
    expect(result.kind).toBe('ok');
    if (result.kind === 'ok') expect(result.port).not.toBe(port);
    expect(server.isRunning()).toBe(true);
  });

  it('random mode surfaces Notice + error after exhausting retries', async () => {
    const stubHttp = {
      load: async () =>
        ({
          createServer: () => ({
            on() {
              /* swallowed */
            },
            off() {
              /* swallowed */
            },
            once(event: string, handler: (err?: NodeJS.ErrnoException) => void) {
              if (event === 'error') {
                setImmediate(() => {
                  const err = Object.assign(new Error('addr in use'), { code: 'EADDRINUSE' });
                  handler(err);
                });
              }
            },
            listen() {
              /* swallowed */
            },
            close(cb: (err?: Error) => void) {
              cb();
            },
          }),
        }) as unknown as typeof nodeHttp,
    };
    const out = makeServer({ http: stubHttp });
    server = out.server;
    const result = await server.onEnable({ requestedPort: 25000, token: TOKEN, mode: 'random' });
    expect(result.kind).toBe('error');
    expect(out.notice).toHaveBeenCalledWith(
      'Jim MCP port unavailable; configure manually in settings.',
    );
  });

  it('stop closes the listener and logs mcp.server.stop', async () => {
    const port = await findFreePort();
    const out = makeServer();
    server = out.server;
    await server.onEnable({ requestedPort: port, token: TOKEN, mode: 'override' });
    await server.stop();
    expect(server.isRunning()).toBe(false);
    expect(out.sink.lines.join('\n')).toContain('mcp.server.stop');
  });

  it('restart (onRotateToken) stops + restarts on the same port', async () => {
    const port = await findFreePort();
    const out = makeServer();
    server = out.server;
    await server.onEnable({ requestedPort: port, token: TOKEN, mode: 'override' });
    const result = await server.onRotateToken({
      requestedPort: port,
      token: '550e8400-e29b-41d4-a716-446655440001',
      mode: 'override',
    });
    expect(result).toEqual({ kind: 'ok', port });
    expect(server.isRunning()).toBe(true);
  });

  it('start is idempotent while running', async () => {
    const port = await findFreePort();
    const out = makeServer();
    server = out.server;
    await server.onEnable({ requestedPort: port, token: TOKEN, mode: 'override' });
    const result = await server.onEnable({
      requestedPort: port,
      token: TOKEN,
      mode: 'override',
    });
    expect(result).toEqual({ kind: 'ok', port });
  });

  it('stop is a no-op when already stopped', async () => {
    const out = makeServer();
    server = out.server;
    await server.stop();
    expect(server.isRunning()).toBe(false);
  });
});

describe('JimMcpServer auth gate (F03)', () => {
  let server: JimMcpServer | null = null;

  afterEach(async () => {
    if (server) await server.stop();
    server = null;
  });

  async function httpRequest(
    port: number,
    method: string,
    path: string,
    headers: Record<string, string> = {},
    body?: string,
  ): Promise<{
    status: number;
    body: string;
    headers: Record<string, string | string[] | undefined>;
  }> {
    return new Promise((resolve, reject) => {
      const req = nodeHttp.request(
        {
          host: MCP_BIND_HOST,
          port,
          method,
          path,
          headers,
        },
        (res) => {
          const chunks: Buffer[] = [];
          res.on('data', (c: Buffer) => chunks.push(c));
          res.on('end', () => {
            resolve({
              status: res.statusCode ?? 0,
              body: Buffer.concat(chunks).toString('utf8'),
              headers: res.headers,
            });
          });
        },
      );
      req.on('error', reject);
      if (body) req.write(body);
      req.end();
    });
  }

  it('rejects POST /mcp without Authorization with HTTP 401 + -32001 envelope', async () => {
    const port = await findFreePort();
    const out = makeServer();
    server = out.server;
    await server.onEnable({ requestedPort: port, token: TOKEN, mode: 'override' });
    const res = await httpRequest(
      port,
      'POST',
      '/mcp',
      { 'Content-Type': 'application/json' },
      '{}',
    );
    expect(res.status).toBe(401);
    const body = JSON.parse(res.body);
    expect(body.error.code).toBe(-32001);
    expect(body.error.message).toBe('auth-required');
    expect(body.error.data.reason).toBe('auth-required');
    expect(res.headers['access-control-allow-origin']).toBe('null');
    expect(res.headers['www-authenticate']).toContain('Bearer');
  });

  it('rejects GET /mcp/sse without Authorization with HTTP 401 (SSE upgrade gated)', async () => {
    const port = await findFreePort();
    const out = makeServer();
    server = out.server;
    await server.onEnable({ requestedPort: port, token: TOKEN, mode: 'override' });
    const res = await httpRequest(port, 'GET', '/mcp', {
      Accept: 'text/event-stream',
    });
    expect(res.status).toBe(401);
    expect(res.headers['content-type']).toContain('application/json');
  });

  it('rejects POST /mcp with wrong bearer with HTTP 401', async () => {
    const port = await findFreePort();
    const out = makeServer();
    server = out.server;
    await server.onEnable({ requestedPort: port, token: TOKEN, mode: 'override' });
    const res = await httpRequest(
      port,
      'POST',
      '/mcp',
      { Authorization: 'Bearer wrong-token', 'Content-Type': 'application/json' },
      '{}',
    );
    expect(res.status).toBe(401);
  });

  it('passes through to transport when Authorization matches', async () => {
    const port = await findFreePort();
    const out = makeServer();
    server = out.server;
    await server.onEnable({ requestedPort: port, token: TOKEN, mode: 'override' });
    const res = await httpRequest(
      port,
      'POST',
      '/mcp',
      { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
      '{}',
    );
    expect(res.status).not.toBe(401);
  });

  it('emits mcp.auth.fail log on rejection', async () => {
    const port = await findFreePort();
    const out = makeServer();
    server = out.server;
    await server.onEnable({ requestedPort: port, token: TOKEN, mode: 'override' });
    out.sink.lines.length = 0;
    await httpRequest(port, 'POST', '/mcp', {}, '{}');
    const authFailLines = out.sink.lines.filter((l) => l.includes('mcp.auth.fail'));
    expect(authFailLines.length).toBe(1);
    for (const line of out.sink.lines) expect(line).not.toContain(TOKEN);
  });

  it('sets Access-Control-Allow-Origin: null on responses', async () => {
    const port = await findFreePort();
    const out = makeServer();
    server = out.server;
    await server.onEnable({ requestedPort: port, token: TOKEN, mode: 'override' });
    const res = await httpRequest(port, 'POST', '/mcp', {}, '{}');
    expect(res.headers['access-control-allow-origin']).toBe('null');
  });
});

describe('JimMcpServer tool/prompt extension points', () => {
  let server: JimMcpServer | null = null;

  afterEach(async () => {
    if (server) await server.stop();
    server = null;
  });

  it('registers pending tools + prompts when the server starts', async () => {
    const port = await findFreePort();
    const out = makeServer();
    server = out.server;
    const toolHandler = () => undefined;
    const promptHandler = () => undefined;
    server.registerTool('vault_info', { description: 'd' }, toolHandler);
    server.registerPrompt('import_csv', { description: 'p' }, promptHandler);
    await server.onEnable({ requestedPort: port, token: TOKEN, mode: 'override' });
    expect(server.isRunning()).toBe(true);
  });
});
