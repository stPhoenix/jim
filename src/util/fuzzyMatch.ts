export interface FuzzyResult {
  readonly matched: boolean;
  readonly score: number;
}

const NO_MATCH: FuzzyResult = { matched: false, score: 0 };
const EMPTY_PASS: FuzzyResult = { matched: true, score: 0 };

const SUBSTRING_BONUS = 1000;
const WORD_BOUNDARY_BONUS = 50;
const PREFIX_BONUS = 25;

export function fuzzyMatch(query: string, target: string): FuzzyResult {
  const q = query.trim().toLowerCase();
  if (q.length === 0) return EMPTY_PASS;
  const t = target.toLowerCase();

  const substringIdx = t.indexOf(q);
  if (substringIdx !== -1) {
    let score = SUBSTRING_BONUS + q.length * 2;
    if (substringIdx === 0) score += PREFIX_BONUS;
    else if (isBoundary(t.charAt(substringIdx - 1))) score += WORD_BOUNDARY_BONUS;
    return { matched: true, score };
  }

  let qi = 0;
  let score = 0;
  let prevMatchIdx = -2;
  for (let ti = 0; ti < t.length && qi < q.length; ti++) {
    if (t[ti] !== q[qi]) continue;
    score += 1;
    if (ti === prevMatchIdx + 1) score += 2;
    if (ti === 0 || isBoundary(t[ti - 1]!)) score += 1;
    prevMatchIdx = ti;
    qi++;
  }
  if (qi < q.length) return NO_MATCH;
  return { matched: true, score };
}

function isBoundary(ch: string): boolean {
  return ch === ' ' || ch === '-' || ch === '_' || ch === '/' || ch === '.' || ch === ',';
}
