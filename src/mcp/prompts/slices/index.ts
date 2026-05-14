import type { InstructionsName } from '@/mcp/schemas';
import { importSlices } from './import';

export const instructionSlices: ReadonlyMap<InstructionsName, string> = new Map<
  InstructionsName,
  string
>([...importSlices]);

export function getInstructionSlice(name: InstructionsName): string {
  const slice = instructionSlices.get(name);
  if (slice === undefined) {
    throw new Error(`unknown instruction slice: ${name}`);
  }
  return slice;
}
