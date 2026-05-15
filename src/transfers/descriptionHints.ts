const KEYWORDS = [
  'transfer',
  'payment',
  'thank you',
  'thank u',
  'to savings',
  'from savings',
  'to checking',
  'from checking',
  'to credit',
  'from credit',
  'xfer',
  'e-transfer',
  'ach',
  'wire',
] as const;

const KEYWORD_REGEX = new RegExp(
  `\\b(?:${KEYWORDS.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\b`,
  'i',
);

const LAST_FOUR_REGEX = /\b\d{4}\b/g;

const norm = (s: string): string => s.trim().toLowerCase();

export interface DescriptionHintSignals {
  readonly keyword: boolean;
  readonly accountName: boolean;
  readonly last4: boolean;
}

export interface HintInput {
  readonly description: string;
  readonly counterpartyAccountName: string;
}

export function computeHintSignals(a: HintInput, b: HintInput): DescriptionHintSignals {
  const aDesc = norm(a.description);
  const bDesc = norm(b.description);
  const aAccName = norm(a.counterpartyAccountName);
  const bAccName = norm(b.counterpartyAccountName);

  const keyword =
    (aDesc.length > 0 && KEYWORD_REGEX.test(aDesc)) ||
    (bDesc.length > 0 && KEYWORD_REGEX.test(bDesc));

  const accountName =
    (aAccName.length > 0 && aDesc.length > 0 && aDesc.includes(aAccName)) ||
    (bAccName.length > 0 && bDesc.length > 0 && bDesc.includes(bAccName));

  const last4 = last4Hint(aDesc, aAccName) || last4Hint(bDesc, bAccName);

  return { keyword, accountName, last4 };
}

function last4Hint(description: string, counterpartyAccountName: string): boolean {
  if (description.length === 0 || counterpartyAccountName.length === 0) return false;
  const matches = description.match(LAST_FOUR_REGEX);
  if (!matches) return false;
  for (const m of matches) {
    if (counterpartyAccountName.includes(m)) return true;
  }
  return false;
}

export function anyHint(s: DescriptionHintSignals): boolean {
  return s.keyword || s.accountName || s.last4;
}

export const __testing = { KEYWORDS, KEYWORD_REGEX, LAST_FOUR_REGEX };
