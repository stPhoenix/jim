import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { MCPSection, type MCPSectionProps } from './MCPSection';
import { generateToken, type McpStatus } from '@/mcp';

const SAMPLE_TOKEN = '550e8400-e29b-41d4-a716-446655440000';
const SAMPLE_PORT = 28475;

function MCPSectionHarness(props: Partial<MCPSectionProps> & { initialEnabled?: boolean }) {
  const [enabled, setEnabled] = useState(props.initialEnabled ?? props.enabled ?? false);
  const [port, setPort] = useState<number | null>(props.port ?? null);
  const [token, setToken] = useState<string | null>(props.token ?? null);
  const status: McpStatus =
    props.status ?? (enabled && port != null ? { kind: 'running', port } : { kind: 'stopped' });

  return (
    <MCPSection
      enabled={enabled}
      port={port}
      token={token}
      status={status}
      vaultName={props.vaultName ?? 'Sample Vault'}
      onToggleEnabled={(next) => {
        setEnabled(next);
        if (next) {
          if (port == null) setPort(SAMPLE_PORT);
          if (token == null) setToken(SAMPLE_TOKEN);
        }
        props.onToggleEnabled?.(next);
      }}
      onChangePort={(next) => {
        setPort(next);
        props.onChangePort?.(next);
      }}
      onCopyToken={props.onCopyToken ?? (async () => undefined)}
      onRegenerateToken={
        props.onRegenerateToken ??
        (async () => {
          setToken(generateToken());
        })
      }
      onCopySnippet={props.onCopySnippet ?? (async () => undefined)}
      confirmRegenerate={props.confirmRegenerate ?? (async () => true)}
      notify={props.notify ?? fn()}
    />
  );
}

const meta: Meta<typeof MCPSectionHarness> = {
  title: 'F01 / MCPSection',
  component: MCPSectionHarness,
  parameters: { layout: 'padded' },
};
export default meta;

type Story = StoryObj<typeof MCPSectionHarness>;

export const Disabled: Story = {
  name: 'mcp:disabled',
  args: {
    initialEnabled: false,
    port: null,
    token: null,
    status: { kind: 'stopped' },
    vaultName: 'Sample Vault',
  },
};

export const Enabling: Story = {
  name: 'mcp:enabling',
  args: {
    initialEnabled: true,
    port: SAMPLE_PORT,
    token: SAMPLE_TOKEN,
    status: { kind: 'enabling' },
    vaultName: 'Sample Vault',
  },
};

export const Running: Story = {
  name: 'mcp:running',
  args: {
    initialEnabled: true,
    port: SAMPLE_PORT,
    token: SAMPLE_TOKEN,
    status: { kind: 'running', port: SAMPLE_PORT },
    vaultName: 'Sample Vault',
  },
};

export const RunningTokenVisible: Story = {
  name: 'mcp:running-token-visible',
  args: {
    initialEnabled: true,
    port: SAMPLE_PORT,
    token: SAMPLE_TOKEN,
    status: { kind: 'running', port: SAMPLE_PORT },
    vaultName: 'Sample Vault',
  },
  play: async ({ canvasElement }) => {
    const root = canvasElement as HTMLElement;
    const buttons = Array.from(root.querySelectorAll('button')) as HTMLButtonElement[];
    const showBtn = buttons.find((b) => b.textContent?.includes('Show'));
    showBtn?.click();
  },
};

export const Stopping: Story = {
  name: 'mcp:stopping',
  args: {
    initialEnabled: true,
    port: SAMPLE_PORT,
    token: SAMPLE_TOKEN,
    status: { kind: 'stopping' },
    vaultName: 'Sample Vault',
  },
};

export const Regenerating: Story = {
  name: 'mcp:regenerating',
  args: {
    initialEnabled: true,
    port: SAMPLE_PORT,
    token: SAMPLE_TOKEN,
    status: { kind: 'regenerating' },
    vaultName: 'Sample Vault',
  },
};

export const ErrorPort: Story = {
  name: 'mcp:error-port',
  args: {
    initialEnabled: true,
    port: SAMPLE_PORT,
    token: SAMPLE_TOKEN,
    status: { kind: 'error', message: `port ${SAMPLE_PORT} in use` },
    vaultName: 'Sample Vault',
  },
};

export const CustomPort: Story = {
  name: 'mcp:custom-port',
  args: {
    initialEnabled: true,
    port: 30000,
    token: SAMPLE_TOKEN,
    status: { kind: 'running', port: 30000 },
    vaultName: 'Sample Vault',
  },
};

export const EmptyVaultName: Story = {
  name: 'mcp:empty-vault-name',
  args: {
    initialEnabled: true,
    port: SAMPLE_PORT,
    token: SAMPLE_TOKEN,
    status: { kind: 'running', port: SAMPLE_PORT },
    vaultName: '',
  },
};
