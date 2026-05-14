import { useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Eye, EyeOff, RefreshCw } from 'lucide-react';
import {
  MCP_PORT_MAX,
  MCP_PORT_MIN,
  buildConfigSnippet,
  formatStatusText,
  maskToken,
  parsePortInput,
  type McpStatus,
} from '@/mcp';

const TOKEN_REVEAL_MS = 30_000;

export interface MCPSectionProps {
  readonly enabled: boolean;
  readonly port: number | null;
  readonly token: string | null;
  readonly status: McpStatus;
  readonly vaultName: string;
  readonly onToggleEnabled: (next: boolean) => void;
  readonly onChangePort: (port: number | null) => void;
  readonly onCopyToken: (token: string) => Promise<void>;
  readonly onRegenerateToken: () => Promise<void>;
  readonly onCopySnippet: (snippet: string) => Promise<void>;
  readonly confirmRegenerate: () => Promise<boolean>;
  readonly notify: (message: string, tone: 'info' | 'success' | 'error') => void;
}

export function MCPSection(props: MCPSectionProps) {
  const [tokenVisible, setTokenVisible] = useState(false);
  const [portDraft, setPortDraft] = useState<string>(props.port == null ? '' : String(props.port));
  const [portError, setPortError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'copy-token' | 'regenerate' | 'copy-snippet' | null>(null);
  const revealTimer = useRef<number | null>(null);

  useEffect(() => {
    setPortDraft(props.port == null ? '' : String(props.port));
  }, [props.port]);

  useEffect(() => {
    return () => {
      if (revealTimer.current !== null) {
        window.clearTimeout(revealTimer.current);
        revealTimer.current = null;
      }
    };
  }, []);

  const snippet = useMemo(() => {
    if (!props.enabled || props.port == null || props.token == null) return null;
    return buildConfigSnippet({
      vaultName: props.vaultName,
      port: props.port,
      token: props.token,
      masked: false,
    });
  }, [props.enabled, props.port, props.token, props.vaultName]);

  const maskedSnippet = useMemo(() => {
    if (!props.enabled || props.port == null || props.token == null) return null;
    return buildConfigSnippet({
      vaultName: props.vaultName,
      port: props.port,
      token: props.token,
      masked: true,
    });
  }, [props.enabled, props.port, props.token, props.vaultName]);

  const tokenDisplay =
    props.token == null ? '' : tokenVisible ? props.token : maskToken(props.token);

  const handlePortBlur = () => {
    const parsed = parsePortInput(portDraft);
    if (parsed.kind === 'error') {
      setPortError(parsed.reason);
      return;
    }
    setPortError(null);
    if (parsed.kind === 'empty') {
      if (props.port !== null) props.onChangePort(null);
      return;
    }
    if (parsed.port !== props.port) props.onChangePort(parsed.port);
  };

  const handleShowToggle = () => {
    if (revealTimer.current !== null) {
      window.clearTimeout(revealTimer.current);
      revealTimer.current = null;
    }
    setTokenVisible((prev) => {
      const next = !prev;
      if (next) {
        revealTimer.current = window.setTimeout(() => {
          setTokenVisible(false);
          revealTimer.current = null;
        }, TOKEN_REVEAL_MS);
      }
      return next;
    });
  };

  const handleCopyToken = async () => {
    if (props.token == null || busy !== null) return;
    setBusy('copy-token');
    try {
      await props.onCopyToken(props.token);
      props.notify('Token copied.', 'success');
    } catch {
      props.notify('Failed to copy token.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const handleRegenerate = async () => {
    if (busy !== null) return;
    const confirmed = await props.confirmRegenerate();
    if (!confirmed) return;
    setBusy('regenerate');
    try {
      await props.onRegenerateToken();
      props.notify('Jim MCP token regenerated — update host config.', 'success');
    } catch {
      props.notify('Failed to regenerate token.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const handleCopySnippet = async () => {
    if (snippet == null || busy !== null) return;
    setBusy('copy-snippet');
    try {
      await props.onCopySnippet(snippet);
      props.notify('Snippet copied.', 'success');
    } catch {
      props.notify('Failed to copy snippet.', 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <section
      className="jim-panel-section jim-settings-section jim-mcp-section"
      data-jim-mcp-enabled={props.enabled ? 'true' : 'false'}
    >
      <div className="jim-panel-section-title">
        <h3>MCP server</h3>
        <p className="jim-form-helper">Local MCP endpoint for agent hosts. Off by default.</p>
      </div>
      <div className="jim-settings-section-body">
        <label className="jim-settings-inline">
          <span>Enable server</span>
          <input
            type="checkbox"
            checked={props.enabled}
            onChange={(e) => props.onToggleEnabled(e.target.checked)}
          />
        </label>

        <p className="jim-settings-readonly">
          Status:{' '}
          <code data-jim-mcp-status={props.status.kind}>{formatStatusText(props.status)}</code>
        </p>

        {props.enabled && (
          <>
            <label className="jim-settings-inline">
              <span>Port</span>
              <input
                type="text"
                inputMode="numeric"
                value={portDraft}
                placeholder={`${MCP_PORT_MIN}–${MCP_PORT_MAX - 1}`}
                onChange={(e) => {
                  setPortDraft(e.target.value);
                  if (portError) setPortError(null);
                }}
                onBlur={handlePortBlur}
              />
            </label>
            <p className="jim-form-helper">Empty = random at next enable. Bind: 127.0.0.1 only.</p>
            {portError && (
              <p className="jim-settings-error" role="alert">
                {portError}
              </p>
            )}

            <div className="jim-settings-inline jim-mcp-token-row">
              <span>Token</span>
              <code className="jim-mcp-token-value">{tokenDisplay || '—'}</code>
            </div>
            <span className="jim-action-cluster">
              <button
                type="button"
                className="jim-settings-button jim-secondary"
                onClick={handleShowToggle}
                disabled={props.token == null}
                aria-label={tokenVisible ? 'Hide token' : 'Show token'}
              >
                {tokenVisible ? <EyeOff size={14} /> : <Eye size={14} />}
                <span>{tokenVisible ? 'Hide' : 'Show'}</span>
              </button>
              <button
                type="button"
                className="jim-settings-button jim-secondary"
                onClick={() => void handleCopyToken()}
                disabled={props.token == null || busy !== null}
              >
                <Copy size={14} />
                <span>Copy</span>
              </button>
              <button
                type="button"
                className="jim-settings-button jim-tertiary"
                onClick={() => void handleRegenerate()}
                disabled={busy !== null}
              >
                <RefreshCw size={14} />
                <span>{busy === 'regenerate' ? 'Regenerating…' : 'Regenerate'}</span>
              </button>
            </span>

            {snippet && maskedSnippet && (
              <div className="jim-mcp-snippet-block">
                <p className="jim-form-helper">Host config snippet (paste into your MCP host).</p>
                <pre className="jim-mcp-snippet" aria-label="MCP host config snippet">
                  {maskedSnippet}
                </pre>
                <button
                  type="button"
                  className="jim-settings-button jim-secondary"
                  onClick={() => void handleCopySnippet()}
                  disabled={busy !== null}
                >
                  <Copy size={14} />
                  <span>{busy === 'copy-snippet' ? 'Copying…' : 'Copy snippet'}</span>
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
