import importOverview from './import_overview.md';
import importPhaseInit from './import_phase_init.md';
import importPhaseInspect from './import_phase_inspect.md';
import importPhaseMap from './import_phase_map.md';
import importPhaseClassify from './import_phase_classify.md';
import importPhaseVerify from './import_phase_verify.md';
import importPhaseFinish from './import_phase_finish.md';
import importHealing from './import_healing.md';
import importErrors from './import_errors.md';
import type { ImportInstructionsName } from '@/mcp/schemas';

export const importSlices: ReadonlyMap<ImportInstructionsName, string> = new Map<
  ImportInstructionsName,
  string
>([
  ['import_overview', importOverview],
  ['import_phase_init', importPhaseInit],
  ['import_phase_inspect', importPhaseInspect],
  ['import_phase_map', importPhaseMap],
  ['import_phase_classify', importPhaseClassify],
  ['import_phase_verify', importPhaseVerify],
  ['import_phase_finish', importPhaseFinish],
  ['import_healing', importHealing],
  ['import_errors', importErrors],
]);
