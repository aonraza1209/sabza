import { describe, expect, it } from '@jest/globals';
import { addDays, daysBetween, monthOf, todayIn } from '../dates';

describe('dates', () => {
  it('adds days across months, years and leap days', () => {
    expect(addDays('2026-12-23', 10)).toBe('2027-01-02');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
  });
  it('counts whole days', () => {
    expect(daysBetween('2026-12-23', '2027-01-02')).toBe(10);
    expect(daysBetween('2026-12-23', '2026-12-20')).toBe(-3);
  });
  it.each(['2027-02-30', '2027-2-3', '', '23/12/2026'])('rejects %p', (d) =>
    expect(() => monthOf(d)).toThrow(),
  );
  it('uses the household time zone, not UTC', () => {
    const lateEveningUtc = new Date('2026-12-22T21:30:00Z');
    expect(todayIn('Asia/Dubai', lateEveningUtc)).toBe('2026-12-23');
    expect(todayIn('UTC', lateEveningUtc)).toBe('2026-12-22');
  });
});
