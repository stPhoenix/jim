import { describe, expect, it } from 'vitest';
import { getInstructionSlice } from '@/mcp/prompts/slices';
import { IMPORT_INSTRUCTIONS_NAMES, type ImportInstructionsName } from '@/mcp/schemas';

const PHASE_SLICES: readonly ImportInstructionsName[] = IMPORT_INSTRUCTIONS_NAMES.filter(
  (name): name is ImportInstructionsName => name.startsWith('import_phase_'),
);

describe('phase-slice structure', () => {
  it('every phase slice has Work and On tool error sections', () => {
    expect(PHASE_SLICES.length).toBeGreaterThan(0);
    for (const name of PHASE_SLICES) {
      const body = getInstructionSlice(name);
      expect(body, `${name} missing "## Work"`).toContain('## Work');
      expect(body, `${name} missing "On tool error" section`).toMatch(/On tool error/i);
    }
  });

  it.each(PHASE_SLICES)('%s never instructs the agent to append to decisions.md', (name) => {
    const body = getInstructionSlice(name);
    expect(body, `${name} must not tell the agent to write decisions.md`).not.toMatch(
      /append .*decisions\.md/i,
    );
  });

  it('overview documents decisions.md as server-maintained', () => {
    const overview = getInstructionSlice('import_overview');
    expect(overview).toMatch(/server-maintained/i);
    expect(overview).toContain('decisions.md');
    expect(overview).toContain('import_get_state');
  });

  it('healing slice documents heal-done logging and regression contract', () => {
    const healing = getInstructionSlice('import_healing');
    expect(healing).toMatch(/heal-done/);
    expect(healing).toMatch(/Regression contract/i);
    expect(healing).toContain('decisions.md');
  });

  it('errors slice documents server-side failed-line write', () => {
    const errors = getInstructionSlice('import_errors');
    expect(errors).toMatch(/failed:/);
    expect(errors).toContain('decisions.md');
    expect(errors).toContain('recommendedSlice');
  });
});
