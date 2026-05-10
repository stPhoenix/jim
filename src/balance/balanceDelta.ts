import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns';

export interface PeriodRange {
  readonly from: string | null;
  readonly to: string | null;
}

export function priorPeriodOf(range: PeriodRange): PeriodRange {
  if (range.from === null || range.to === null) {
    return { from: null, to: null };
  }
  const from = parseISO(range.from);
  const to = parseISO(range.to);
  const days = differenceInCalendarDays(to, from);
  const priorTo = addDays(from, -1);
  const priorFrom = addDays(priorTo, -days);
  return {
    from: format(priorFrom, 'yyyy-MM-dd'),
    to: format(priorTo, 'yyyy-MM-dd'),
  };
}

export function pctChange(prior: number, current: number): number | null {
  if (prior === 0) return null;
  return ((current - prior) / Math.abs(prior)) * 100;
}
