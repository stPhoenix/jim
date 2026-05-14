import { randomUUID } from 'node:crypto';
import type { IncomingMessage, Server as HttpServer, ServerResponse } from 'node:http';
import type { Logger } from '@/logging/logger';
import { isAuthorized } from '@/mcp/authMiddleware';
import { authRequired } from '@/mcp/errors';
import { McpLog } from '@/mcp/logging';
import { generatePort } from '@/mcp/port';
import type { McpLifecycle, McpLifecycleStartArgs, McpLifecycleStartResult } from '@/mcp/runtime';

export const MCP_HTTP_PATH = '/mcp';
export const MCP_BIND_HOST = '127.0.0.1';
export const RANDOM_PORT_RETRY_ATTEMPTS = 4;
const DRAIN_GRACE_MS = 5_000;
const MAX_BODY_BYTES = 4 * 1024 * 1024;

declare const require: (id: string) => unknown;
const nodeRequire: (id: string) => unknown =
  typeof require === 'function' ? require : () => undefined;

type SdkModule = typeof import('@modelcontextprotocol/sdk/server/mcp.js');
type TransportModule = typeof import('@modelcontextprotocol/sdk/server/streamableHttp.js');
type HttpModule = typeof import('node:http');

export interface JimMcpServerHttpHook {
  load(): Promise<HttpModule>;
}

export interface JimMcpServerSdkHook {
  loadMcp(): Promise<SdkModule>;
  loadTransport(): Promise<TransportModule>;
}

export interface JimMcpServerOptions {
  readonly logger: Logger;
  readonly serverInfo: { readonly name: string; readonly version: string };
  readonly notice?: (message: string) => void;
  readonly http?: JimMcpServerHttpHook;
  readonly sdk?: JimMcpServerSdkHook;
  readonly drainGraceMs?: number;
  readonly mcpLog?: McpLog;
}

export interface ToolRegistration {
  readonly kind: 'tool';
  readonly name: string;
  readonly config: Record<string, unknown>;
  readonly handler: (...args: unknown[]) => unknown;
}

export interface PromptRegistration {
  readonly kind: 'prompt';
  readonly name: string;
  readonly config: Record<string, unknown>;
  readonly handler: (...args: unknown[]) => unknown;
}

export type ServerRegistration = ToolRegistration | PromptRegistration;

interface SdkServerLike {
  registerTool: ToolRegistration['handler'];
  registerPrompt: PromptRegistration['handler'];
  connect: (t: unknown) => Promise<void>;
  close: () => Promise<void>;
}

interface TransportLike {
  sessionId?: string;
  onclose?: () => void;
  handleRequest: (req: IncomingMessage, res: ServerResponse, body?: unknown) => Promise<void>;
  close: () => Promise<void>;
}

interface Session {
  readonly server: SdkServerLike;
  readonly transport: TransportLike;
}

interface ActiveBootstrap {
  readonly httpServer: HttpServer;
  readonly port: number;
  readonly sessions: Map<string, Session>;
}

export class JimMcpServer implements McpLifecycle {
  private readonly opts: JimMcpServerOptions;
  private readonly mcpLog: McpLog;
  private active: ActiveBootstrap | null = null;
  private registrations: ServerRegistration[] = [];
  private starting: Promise<McpLifecycleStartResult> | null = null;
  private stopping: Promise<void> | null = null;
  private sdkCached: SdkModule | null = null;
  private transportCached: TransportModule | null = null;
  private httpCached: HttpModule | null = null;

  constructor(opts: JimMcpServerOptions) {
    this.opts = opts;
    this.mcpLog = opts.mcpLog ?? new McpLog(opts.logger);
  }

  isRunning(): boolean {
    return this.active !== null;
  }

  port(): number | null {
    return this.active?.port ?? null;
  }

  registerTool(
    name: string,
    config: Record<string, unknown>,
    handler: ToolRegistration['handler'],
  ): void {
    this.registrations.push({ kind: 'tool', name, config, handler });
  }

  registerPrompt(
    name: string,
    config: Record<string, unknown>,
    handler: PromptRegistration['handler'],
  ): void {
    this.registrations.push({ kind: 'prompt', name, config, handler });
  }

  async onEnable(args: McpLifecycleStartArgs): Promise<McpLifecycleStartResult> {
    return this.startWithPolicy(args);
  }

  async onDisable(): Promise<void> {
    await this.stop();
  }

  async onRotateToken(args: McpLifecycleStartArgs): Promise<McpLifecycleStartResult> {
    await this.stop();
    return this.startWithPolicy(args);
  }

  async restart(args: McpLifecycleStartArgs): Promise<McpLifecycleStartResult> {
    await this.stop();
    return this.startWithPolicy(args);
  }

  async stop(): Promise<void> {
    if (this.stopping) return this.stopping;
    if (!this.active) return;
    const active = this.active;
    const grace = this.opts.drainGraceMs ?? DRAIN_GRACE_MS;
    this.stopping = (async () => {
      try {
        for (const session of active.sessions.values()) {
          try {
            await withTimeout(session.transport.close(), grace, 'transport.close');
          } catch (error) {
            this.opts.logger.error('mcp.session.close.fail', { error: String(error) });
          }
          try {
            await withTimeout(session.server.close(), grace, 'sdk.close');
          } catch (error) {
            this.opts.logger.error('mcp.session.close.fail', { error: String(error) });
          }
        }
        active.sessions.clear();
        await withTimeout(
          new Promise<void>((resolve, reject) => {
            active.httpServer.close((err) => (err ? reject(err) : resolve()));
          }),
          grace,
          'http.close',
        );
        this.mcpLog.serverStop();
      } catch (error) {
        this.opts.logger.error('mcp.server.stop.fail', { error: String(error) });
      } finally {
        this.active = null;
        this.stopping = null;
      }
    })();
    return this.stopping;
  }

  private async startWithPolicy(args: McpLifecycleStartArgs): Promise<McpLifecycleStartResult> {
    if (this.starting) return this.starting;
    if (this.active) return { kind: 'ok', port: this.active.port };
    this.starting = (async () => {
      try {
        if (args.mode === 'override') {
          return await this.bindOnce(args.requestedPort, args.token);
        }
        const tried: number[] = [];
        let candidate = args.requestedPort;
        for (let attempt = 0; attempt < RANDOM_PORT_RETRY_ATTEMPTS; attempt++) {
          tried.push(candidate);
          const result = await this.bindOnce(candidate, args.token);
          if (result.kind === 'ok') return result;
          if (!result.message.includes('EADDRINUSE')) return result;
          candidate = generatePort();
          while (tried.includes(candidate)) candidate = generatePort();
        }
        const message = `port unavailable; configure manually in settings.`;
        this.opts.notice?.('Jim MCP port unavailable; configure manually in settings.');
        return { kind: 'error', message };
      } finally {
        this.starting = null;
      }
    })();
    return this.starting;
  }

  private async bindOnce(port: number, token: string): Promise<McpLifecycleStartResult> {
    const http = await this.loadHttp();
    const sessions = new Map<string, Session>();

    const requestListener = async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
      res.setHeader('Access-Control-Allow-Origin', 'null');
      if (!checkPathname(req, res)) return;
      if (!this.checkAuth(req, res, token)) return;

      const bodyResult = await readPostBody(req);
      if (!bodyResult.ok) {
        writeJsonError(res, 400, {
          code: -32700,
          message: 'parse-error',
          data: { reason: bodyResult.reason },
        });
        return;
      }
      const body = bodyResult.body;

      const session = await this.resolveSession(req, res, body, sessions);
      if (session === null) return;

      try {
        await session.transport.handleRequest(req, res, body);
      } catch (error) {
        this.opts.logger.error('mcp.transport.error', { error: String(error) });
        if (!res.headersSent) {
          writeJsonError(res, 500, {
            code: -32603,
            message: 'internal-error',
            data: { reason: 'internal-error' },
          });
          return;
        }
        if (!res.writableEnded) res.end();
      }
    };

    const httpServer: HttpServer = http.createServer((req, res) => {
      void requestListener(req, res);
    });

    const bindResult = await new Promise<McpLifecycleStartResult>((resolve) => {
      const onError = (err: NodeJS.ErrnoException) => {
        httpServer.off('listening', onListening);
        resolve({ kind: 'error', message: err.code ? `${err.code}: ${err.message}` : err.message });
      };
      const onListening = () => {
        httpServer.off('error', onError);
        resolve({ kind: 'ok', port });
      };
      httpServer.once('error', onError);
      httpServer.once('listening', onListening);
      httpServer.listen(port, MCP_BIND_HOST);
    });

    if (bindResult.kind === 'error') {
      return bindResult;
    }

    this.active = { httpServer, port, sessions };
    this.mcpLog.serverStart({ port });
    return { kind: 'ok', port };
  }

  private checkAuth(req: IncomingMessage, res: ServerResponse, token: string): boolean {
    const authHeader = req.headers['authorization'];
    const provided = Array.isArray(authHeader) ? authHeader[0] : authHeader;
    if (isAuthorized(provided ?? null, token)) return true;
    const remote = req.socket.remoteAddress ?? 'unknown';
    this.mcpLog.authFail({ remote });
    res.statusCode = 401;
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('WWW-Authenticate', 'Bearer realm="jim-mcp"');
    res.end(JSON.stringify({ jsonrpc: '2.0', id: null, error: authRequired() }));
    return false;
  }

  private async resolveSession(
    req: IncomingMessage,
    res: ServerResponse,
    body: unknown,
    sessions: Map<string, Session>,
  ): Promise<Session | null> {
    const sessionHeader = req.headers['mcp-session-id'];
    const sessionId = Array.isArray(sessionHeader) ? sessionHeader[0] : sessionHeader;

    if (sessionId && sessions.has(sessionId)) {
      const existing = sessions.get(sessionId);
      if (existing) return existing;
      res.statusCode = 500;
      res.end();
      return null;
    }
    if (!sessionId && req.method === 'POST' && isInitializePayload(body)) {
      try {
        return await this.createSession(sessions);
      } catch (error) {
        this.opts.logger.error('mcp.session.create.fail', { error: String(error) });
        writeJsonError(res, 500, {
          code: -32603,
          message: 'internal-error',
          data: { reason: 'session-init-failed' },
        });
        return null;
      }
    }
    writeJsonError(res, 400, {
      code: -32000,
      message: 'session-required',
      data: { reason: 'no matching session; send an initialize request first' },
    });
    return null;
  }

  private async createSession(sessions: Map<string, Session>): Promise<Session> {
    const sdk = await this.loadSdk();
    const transportMod = await this.loadTransport();

    const sdkServer = new sdk.McpServer({
      name: this.opts.serverInfo.name,
      version: this.opts.serverInfo.version,
    }) as unknown as SdkServerLike;

    for (const reg of this.registrations) {
      if (reg.kind === 'tool') sdkServer.registerTool(reg.name, reg.config, reg.handler);
      else sdkServer.registerPrompt(reg.name, reg.config, reg.handler);
    }

    const transport = new transportMod.StreamableHTTPServerTransport({
      sessionIdGenerator: () => randomUUID(),
      onsessioninitialized: (sid: string) => {
        sessions.set(sid, { server: sdkServer, transport });
      },
    } as unknown as ConstructorParameters<
      TransportModule['StreamableHTTPServerTransport']
    >[0]) as unknown as TransportLike;

    transport.onclose = () => {
      const sid = transport.sessionId;
      if (sid) sessions.delete(sid);
    };

    await sdkServer.connect(transport);
    return { server: sdkServer, transport };
  }

  private async loadHttp(): Promise<HttpModule> {
    if (this.httpCached) return this.httpCached;
    this.httpCached = this.opts.http
      ? await this.opts.http.load()
      : (nodeRequire('node:http') as HttpModule);
    return this.httpCached;
  }

  private async loadSdk(): Promise<SdkModule> {
    if (this.sdkCached) return this.sdkCached;
    this.sdkCached = this.opts.sdk
      ? await this.opts.sdk.loadMcp()
      : ((await import('@modelcontextprotocol/sdk/server/mcp.js')) as unknown as SdkModule);
    return this.sdkCached;
  }

  private async loadTransport(): Promise<TransportModule> {
    if (this.transportCached) return this.transportCached;
    this.transportCached = this.opts.sdk
      ? await this.opts.sdk.loadTransport()
      : ((await import('@modelcontextprotocol/sdk/server/streamableHttp.js')) as unknown as TransportModule);
    return this.transportCached;
  }
}

function checkPathname(req: IncomingMessage, res: ServerResponse): boolean {
  const url = req.url ?? '';
  const pathname = url.split('?', 1)[0] ?? '';
  if (pathname === MCP_HTTP_PATH || pathname.startsWith(`${MCP_HTTP_PATH}/`)) return true;
  res.statusCode = 404;
  res.end('Not Found');
  return false;
}

function writeJsonError(
  res: ServerResponse,
  status: number,
  error: { code: number; message: string; data?: unknown },
): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify({ jsonrpc: '2.0', id: null, error }));
}

async function readPostBody(
  req: IncomingMessage,
): Promise<{ ok: true; body: unknown } | { ok: false; reason: string }> {
  if (req.method !== 'POST') return { ok: true, body: undefined };
  try {
    return { ok: true, body: await readJsonBody(req) };
  } catch (error) {
    return { ok: false, reason: String(error) };
  }
}

function isInitializePayload(body: unknown): boolean {
  if (body === null || body === undefined) return false;
  const items = Array.isArray(body) ? body : [body];
  for (const item of items) {
    if (
      typeof item === 'object' &&
      item !== null &&
      (item as { method?: unknown }).method === 'initialize'
    ) {
      return true;
    }
  }
  return false;
}

async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = chunk as Buffer;
    total += buf.length;
    if (total > MAX_BODY_BYTES) throw new Error('body too large');
    chunks.push(buf);
  }
  if (chunks.length === 0) return undefined;
  const text = Buffer.concat(chunks).toString('utf8');
  if (text.trim().length === 0) return undefined;
  return JSON.parse(text);
}

async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    return await Promise.race<T>([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} drain timeout after ${ms}ms`)), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
