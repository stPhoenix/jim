import { describe, expect, it } from 'vitest';
import { parseCsvLenient } from '@/csv/parseLenient';

const HEADER = '"Account","Date","Description","CAD$","USD$"';
const ROW = (cad: string) => `MasterCard,2025-07-18,"FOOD BASICS",${cad},,`;
const SAMPLE = [HEADER, ROW('-17.93'), ROW('-20.80'), ROW('400.00'), ''].join('\r\n');

describe('parseCsvLenient', () => {
  it('absorbs trailing empty extras present on every data row', () => {
    const out = parseCsvLenient(SAMPLE);
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    expect(out.headers).toEqual(['Account', 'Date', 'Description', 'CAD$', 'USD$']);
    expect(out.rows).toHaveLength(3);
    expect(out.rows[0]).toEqual({
      Account: 'MasterCard',
      Date: '2025-07-18',
      Description: 'FOOD BASICS',
      CAD$: '-17.93',
      USD$: '',
    });
    expect(out.delimiter).toBe(',');
    expect(out.warnings).toEqual(['absorbed 1 trailing empty field on 3 rows']);
  });

  it('does not warn when widths already match', () => {
    const text = ['a,b,c', '1,2,3', '4,5,6'].join('\n');
    const out = parseCsvLenient(text);
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    expect(out.warnings).toEqual([]);
    expect(out.rows).toHaveLength(2);
  });

  it('fails when extra trailing field is non-empty', () => {
    const text = ['a,b', '1,2,leak', '3,4'].join('\n');
    const out = parseCsvLenient(text);
    expect(out.ok).toBe(false);
    if (out.ok) return;
    expect(out.details.mismatchRowIndex).toBe(0);
    expect(out.details.headerCount).toBe(2);
    expect(out.details.papaCode).toBe('TooManyFields');
    expect(out.details.mismatchRow).toEqual(['1', '2', 'leak']);
  });

  it('fails when data row shorter than header (TooFewFields)', () => {
    const text = ['a,b,c,d', '1,2,3', '4,5,6,7'].join('\n');
    const out = parseCsvLenient(text);
    expect(out.ok).toBe(false);
    if (out.ok) return;
    expect(out.details.mismatchRowIndex).toBe(0);
    expect(out.details.headerCount).toBe(4);
    expect(out.details.papaCode).toBe('TooFewFields');
  });

  it('fails on unterminated quote (structural)', () => {
    const text = 'a,b\n"unterminated,2\n';
    const out = parseCsvLenient(text);
    expect(out.ok).toBe(false);
    if (out.ok) return;
    expect(out.details.papaType).toBeDefined();
    expect(out.details.papaType).not.toBe('FieldMismatch');
  });

  it('returns delimiter when explicitly provided', () => {
    const text = 'a;b;c\n1;2;3\n';
    const out = parseCsvLenient(text, { delimiter: ';' });
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    expect(out.delimiter).toBe(';');
    expect(out.rows).toEqual([{ a: '1', b: '2', c: '3' }]);
  });

  it('rejects duplicate headers', () => {
    const text = 'a,b,a\n1,2,3\n';
    const out = parseCsvLenient(text);
    expect(out.ok).toBe(false);
    if (out.ok) return;
    expect(out.hint).toContain('duplicate header');
  });

  it('reports empty input as a failure', () => {
    const out = parseCsvLenient('');
    expect(out.ok).toBe(false);
  });

  it('absorbs the csv18000-style fixture (8-col header, 9-field rows)', () => {
    const text =
      '"Account Type","Account Number","Transaction Date","Cheque Number","Description 1","Description 2","CAD$","USD$"\r\n' +
      'MasterCard,5415,7/18/2025,,"FOOD BASICS",,-17.93,,\r\n' +
      'MasterCard,5415,7/21/2025,,"DOLLARS MART",,-8.48,,\r\n';
    const out = parseCsvLenient(text);
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    expect(out.headers).toHaveLength(8);
    expect(out.rows).toHaveLength(2);
    expect(out.rows[0]!['USD$']).toBe('');
    expect(out.warnings).toEqual(['absorbed 1 trailing empty field on 2 rows']);
  });
});
