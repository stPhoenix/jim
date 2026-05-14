import { describe, expect, it } from 'vitest';
import { buildConfigSnippet, vaultSlugForSnippet } from '@/mcp/configSnippet';

const TOKEN = '550e8400-e29b-41d4-a716-446655440000';

describe('mcp.configSnippet', () => {
  it('vaultSlugForSnippet kebabs the vault name', () => {
    expect(vaultSlugForSnippet('Personal Vault')).toBe('jim-personal-vault');
    expect(vaultSlugForSnippet('  weird---name  ')).toBe('jim-weird-name');
    expect(vaultSlugForSnippet('')).toBe('jim-default');
    expect(vaultSlugForSnippet('🌀🌀🌀')).toBe('jim-default');
  });

  it('buildConfigSnippet embeds live port + token + bind url', () => {
    const snippet = buildConfigSnippet({
      vaultName: 'My Vault',
      port: 28475,
      token: TOKEN,
    });
    expect(snippet).toContain('"jim-my-vault"');
    expect(snippet).toContain('"http://127.0.0.1:28475/mcp"');
    expect(snippet).toContain(`"Bearer ${TOKEN}"`);
  });

  it('buildConfigSnippet with masked=true never reveals the raw token', () => {
    const snippet = buildConfigSnippet({
      vaultName: 'My Vault',
      port: 28475,
      token: TOKEN,
      masked: true,
    });
    expect(snippet).not.toContain(TOKEN);
    expect(snippet).toMatch(/"Bearer •+"/);
  });

  it('falls back to jim-default for empty vault name', () => {
    const snippet = buildConfigSnippet({ vaultName: '', port: 28475, token: TOKEN });
    expect(snippet).toContain('"jim-default"');
  });
});
