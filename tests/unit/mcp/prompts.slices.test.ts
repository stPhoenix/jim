import { describe, expect, it } from 'vitest';
import { getInstructionSlice, instructionSlices } from '@/mcp/prompts/slices';
import { IMPORT_INSTRUCTIONS_NAMES } from '@/mcp/schemas';

describe('instruction slices registry', () => {
  it('exposes every IMPORT_INSTRUCTIONS_NAMES entry', () => {
    for (const name of IMPORT_INSTRUCTIONS_NAMES) {
      expect(instructionSlices.has(name)).toBe(true);
    }
  });

  it('registry size matches enum size (no extras, no gaps)', () => {
    expect(instructionSlices.size).toBe(IMPORT_INSTRUCTIONS_NAMES.length);
  });

  it.each(IMPORT_INSTRUCTIONS_NAMES)('slice %s resolves to non-empty string', (name) => {
    const body = getInstructionSlice(name);
    expect(typeof body).toBe('string');
    expect(body.length).toBeGreaterThan(20);
  });

  it('overview lists every phase slice name', () => {
    const overview = getInstructionSlice('import_overview');
    expect(overview).toContain('import_phase_init');
    expect(overview).toContain('import_phase_inspect');
    expect(overview).toContain('import_phase_map');
    expect(overview).toContain('import_phase_classify');
    expect(overview).toContain('import_phase_verify');
    expect(overview).toContain('import_phase_finish');
  });

  it('healing slice mentions regression contract', () => {
    const healing = getInstructionSlice('import_healing');
    expect(healing).toMatch(/import_get_state/i);
    expect(healing.toLowerCase()).toContain('regress');
  });

  it('errors slice lists every documented MCP error code', () => {
    const errors = getInstructionSlice('import_errors');
    for (const code of [
      '-32001',
      '-32010',
      '-32011',
      '-32012',
      '-32013',
      '-32016',
      '-32017',
      '-32020',
    ]) {
      expect(errors).toContain(code);
    }
  });

  it('getInstructionSlice throws for an unknown name', () => {
    // @ts-expect-error — testing runtime guard
    expect(() => getInstructionSlice('does_not_exist')).toThrow(/unknown instruction slice/);
  });
});
