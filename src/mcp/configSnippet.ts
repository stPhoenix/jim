import { maskToken } from '@/mcp/auth';

export interface ConfigSnippetInput {
  readonly vaultName: string;
  readonly port: number;
  readonly token: string;
  readonly masked?: boolean;
}

export function vaultSlugForSnippet(vaultName: string): string {
  const trimmed = vaultName.trim();
  if (trimmed.length === 0) return 'jim-default';
  const slug = trimmed
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, ''); // NOSONAR — anchored alternation, no overlap, O(n)
  return slug.length === 0 ? 'jim-default' : `jim-${slug}`;
}

export function buildConfigSnippet(input: ConfigSnippetInput): string {
  const key = vaultSlugForSnippet(input.vaultName);
  const tokenText = input.masked ? maskToken(input.token) : input.token;
  const obj = {
    mcpServers: {
      [key]: {
        url: `http://127.0.0.1:${input.port}/mcp`,
        headers: {
          Authorization: `Bearer ${tokenText}`,
        },
      },
    },
  };
  return JSON.stringify(obj, null, 2);
}
