import type { Logger } from '@/logging/logger';
import { generateToken } from '@/mcp/auth';
import { generatePort, isValidPort } from '@/mcp/port';
import {
  DEFAULT_MCP_SETTINGS,
  STATUS_STOPPED,
  type McpSettings,
  type McpStatus,
} from '@/mcp/settings';

export type McpPortMode = 'random' | 'override';

export interface McpLifecycleStartArgs {
  readonly requestedPort: number;
  readonly token: string;
  readonly mode: McpPortMode;
}

export type McpLifecycleStartResult =
  | { readonly kind: 'ok'; readonly port: number }
  | { readonly kind: 'error'; readonly message: string };

export interface McpLifecycle {
  onEnable(args: McpLifecycleStartArgs): Promise<McpLifecycleStartResult>;
  onDisable(): Promise<void>;
  onRotateToken(args: McpLifecycleStartArgs): Promise<McpLifecycleStartResult>;
}

export interface McpRuntimeOptions {
  readonly initial?: McpSettings;
  readonly persist: (settings: McpSettings) => Promise<void>;
  readonly logger?: Logger;
  readonly lifecycle?: McpLifecycle;
}

export interface McpSnapshot {
  readonly enabled: boolean;
  readonly port: number | null;
  readonly token: string | null;
  readonly status: McpStatus;
}

export class McpRuntime {
  private settings: McpSettings;
  private status: McpStatus = STATUS_STOPPED;
  private listeners: Set<() => void> = new Set();
  private readonly opts: McpRuntimeOptions;
  private snapshot: McpSnapshot;

  constructor(opts: McpRuntimeOptions) {
    this.opts = opts;
    this.settings = opts.initial ?? { ...DEFAULT_MCP_SETTINGS };
    this.snapshot = this.buildSnapshot();
  }

  getSnapshot(): McpSnapshot {
    return this.snapshot;
  }

  getSettings(): McpSettings {
    return this.settings;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private buildSnapshot(): McpSnapshot {
    return {
      enabled: this.settings.enabled,
      port: this.settings.port,
      token: this.settings.token,
      status: this.status,
    };
  }

  private emit(): void {
    this.snapshot = this.buildSnapshot();
    for (const listener of this.listeners) listener();
  }

  async setEnabled(next: boolean): Promise<void> {
    if (next === this.settings.enabled) return;
    if (next) await this.enable();
    else await this.disable();
  }

  private async enable(): Promise<void> {
    const mode: McpPortMode = this.settings.port === null ? 'random' : 'override';
    const port = this.settings.port ?? generatePort();
    const token = this.settings.token ?? generateToken();
    this.settings = { enabled: true, port, token };
    this.status = { kind: 'enabling' };
    await this.opts.persist(this.settings);
    this.opts.logger?.info('mcp.settings.enabled', { port });
    this.emit();
    if (!this.opts.lifecycle) return;
    const result = await this.opts.lifecycle.onEnable({ requestedPort: port, token, mode });
    await this.applyLifecycleResult(result, port);
    this.emit();
  }

  private async applyLifecycleResult(
    result: McpLifecycleStartResult,
    requestedPort: number,
  ): Promise<void> {
    if (result.kind === 'ok') {
      if (result.port !== requestedPort) {
        this.settings = { ...this.settings, port: result.port };
        await this.opts.persist(this.settings);
      }
      this.status = { kind: 'running', port: result.port };
    } else {
      this.status = { kind: 'error', message: result.message };
    }
  }

  private async disable(): Promise<void> {
    this.settings = { ...this.settings, enabled: false };
    this.status = { kind: 'stopping' };
    this.emit();
    if (this.opts.lifecycle) {
      try {
        await this.opts.lifecycle.onDisable();
      } catch (error) {
        this.opts.logger?.error('mcp.disable.fail', { error: String(error) });
      }
    }
    await this.opts.persist(this.settings);
    this.opts.logger?.info('mcp.settings.disabled', {});
    this.status = STATUS_STOPPED;
    this.emit();
  }

  async setPort(port: number | null): Promise<void> {
    if (port === this.settings.port) return;
    if (port !== null && !isValidPort(port)) return;
    this.settings = { ...this.settings, port };
    await this.opts.persist(this.settings);
    this.opts.logger?.info('mcp.settings.port', { port });
    this.emit();
  }

  async regenerateToken(): Promise<void> {
    const token = generateToken();
    this.settings = { ...this.settings, token };
    this.status = { kind: 'regenerating' };
    this.emit();
    await this.opts.persist(this.settings);
    this.opts.logger?.info('mcp.settings.token.rotated', {});
    if (this.opts.lifecycle && this.settings.enabled && this.settings.port !== null) {
      const mode: McpPortMode = 'override';
      const result = await this.opts.lifecycle.onRotateToken({
        requestedPort: this.settings.port,
        token,
        mode,
      });
      if (result.kind === 'ok') {
        if (result.port !== this.settings.port) {
          this.settings = { ...this.settings, port: result.port };
          await this.opts.persist(this.settings);
        }
        this.status = { kind: 'running', port: result.port };
      } else {
        this.status = { kind: 'error', message: result.message };
      }
    } else {
      this.status = this.settings.enabled ? { kind: 'enabling' } : STATUS_STOPPED;
    }
    this.emit();
  }

  markRunning(port: number): void {
    this.settings = { ...this.settings, port };
    this.status = { kind: 'running', port };
    this.emit();
  }

  markStopped(): void {
    this.status = STATUS_STOPPED;
    this.emit();
  }

  markError(message: string): void {
    this.status = { kind: 'error', message };
    this.emit();
  }
}

export interface McpPublic {
  readonly port: number | null;
  readonly token: string | null;
  readonly status: McpStatus;
  onStatusChange(listener: (status: McpStatus) => void): () => void;
}

export function createMcpPublic(runtime: McpRuntime): McpPublic {
  return {
    get port() {
      return runtime.getSnapshot().port;
    },
    get token() {
      return runtime.getSnapshot().token;
    },
    get status() {
      return runtime.getSnapshot().status;
    },
    onStatusChange(listener) {
      return runtime.subscribe(() => listener(runtime.getSnapshot().status));
    },
  };
}
