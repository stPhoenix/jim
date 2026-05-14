import { describe, expect, it } from 'vitest';
import { CsvInspectInputShape, csvInspectConfig } from '@/mcp/tools/csvInspect';
import { categoriesExistingConfig } from '@/mcp/tools/categoriesExisting';
import {
  ImportWriteClassificationsInputShape,
  importWriteClassificationsConfig,
} from '@/mcp/tools/importClassifications';
import { ImportCommitInputShape, importCommitConfig } from '@/mcp/tools/importCommit';
import { ImportDryRunInputShape, importDryRunConfig } from '@/mcp/tools/importDryRun';
import {
  ImportGetInstructionsInputShape,
  importGetInstructionsConfig,
} from '@/mcp/tools/importInstructions';
import { ImportWriteMappingInputShape, importWriteMappingConfig } from '@/mcp/tools/importMapping';
import { ImportGetStateInputShape, importGetStateConfig } from '@/mcp/tools/importState';
import {
  ImportCreateWorkdirInputShape,
  importCreateWorkdirConfig,
} from '@/mcp/tools/importWorkdir';
import { vaultInfoConfig } from '@/mcp/tools/vaultInfo';

describe('tool configs publish inputSchema (catches MCP SDK bug 1)', () => {
  it('parameterized tools wire the raw shape', () => {
    expect(csvInspectConfig().inputSchema).toBe(CsvInspectInputShape);
    expect(importCreateWorkdirConfig().inputSchema).toBe(ImportCreateWorkdirInputShape);
    expect(importWriteMappingConfig().inputSchema).toBe(ImportWriteMappingInputShape);
    expect(importWriteClassificationsConfig().inputSchema).toBe(
      ImportWriteClassificationsInputShape,
    );
    expect(importDryRunConfig().inputSchema).toBe(ImportDryRunInputShape);
    expect(importCommitConfig().inputSchema).toBe(ImportCommitInputShape);
    expect(importGetStateConfig().inputSchema).toBe(ImportGetStateInputShape);
    expect(importGetInstructionsConfig().inputSchema).toBe(ImportGetInstructionsInputShape);
  });

  it('zero-arg tools publish empty inputSchema (for client visibility)', () => {
    expect(vaultInfoConfig().inputSchema).toEqual({});
    expect(categoriesExistingConfig().inputSchema).toEqual({});
  });
});
