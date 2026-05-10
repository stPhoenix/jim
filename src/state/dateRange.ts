import { endOfMonth, format, startOfMonth, startOfYear, subMonths, subYears } from 'date-fns';

export type DateRangePreset =
  | 'this-month'
  | 'last-month'
  | 'ytd'
  | 'last-12-months'
  | 'all-time'
  | 'custom';

export interface DateRange {
  readonly preset: DateRangePreset;
  readonly from?: string;
  readonly to?: string;
}

export interface ResolvedDateRange {
  readonly from: string | null;
  readonly to: string | null;
}

const fmt = (d: Date): string => format(d, 'yyyy-MM-dd');

export function resolveDateRange(range: DateRange, today: Date): ResolvedDateRange {
  switch (range.preset) {
    case 'this-month':
      return { from: fmt(startOfMonth(today)), to: fmt(endOfMonth(today)) };
    case 'last-month': {
      const lm = subMonths(today, 1);
      return { from: fmt(startOfMonth(lm)), to: fmt(endOfMonth(lm)) };
    }
    case 'ytd':
      return { from: fmt(startOfYear(today)), to: fmt(today) };
    case 'last-12-months':
      return { from: fmt(subYears(today, 1)), to: fmt(today) };
    case 'all-time':
      return { from: null, to: null };
    case 'custom':
      return { from: range.from ?? null, to: range.to ?? null };
  }
}
