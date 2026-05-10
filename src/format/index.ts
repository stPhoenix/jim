import { format as formatFns, parseISO } from 'date-fns';

export interface FormatOptions {
  readonly locale?: string;
}

declare global {
  interface Window {
    moment?: { locale?: () => string };
  }
}

export function resolveLocale(opts?: FormatOptions): string | undefined {
  if (opts?.locale) return opts.locale;
  if (typeof window !== 'undefined' && window.moment?.locale) {
    try {
      return window.moment.locale();
    } catch {
      return undefined;
    }
  }
  return undefined;
}

export function formatAmount(value: number, currency: string, opts?: FormatOptions): string {
  const locale = resolveLocale(opts);
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatDate(iso: string, kind: 'short' | 'long', opts?: FormatOptions): string {
  const date = parseISO(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const locale = resolveLocale(opts);
  if (locale) {
    if (kind === 'short') {
      return new Intl.DateTimeFormat(locale, {
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
      }).format(date);
    }
    return new Intl.DateTimeFormat(locale, { dateStyle: 'long' }).format(date);
  }
  return formatFns(date, kind === 'short' ? 'P' : 'PPP');
}
