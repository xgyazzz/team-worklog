import { describe, expect, it } from 'vitest';
import {
  calcWorkMinutes,
  END_TIME_OPTIONS, START_TIME_OPTIONS, getTodayIsoDate,
  formatClockCell,
  formatDurationJapanese,
  formatMinutesToClock,
  isSameYearMonth,
} from './time';

describe('time utilities', () => {
  it('supports late-night end time up to 28:00', () => {
    const last = END_TIME_OPTIONS[END_TIME_OPTIONS.length - 1];
    expect(last.minutes).toBe(28 * 60);
    expect(last.label).toBe('28:00');
  });

  it('calculates net working minutes subtracting break time', () => {
    const res = calcWorkMinutes(19 * 60, 21 * 60 + 30, 15);
    expect(res.valid).toBe(true);
    expect(res.workMinutes).toBe(135);
  });

  it('calculates late-night work crossing midnight (e.g. 22:30 to 25:30)', () => {
    const res = calcWorkMinutes(22 * 60 + 30, 25 * 60 + 30, 30);
    expect(res.valid).toBe(true);
    expect(res.workMinutes).toBe(150);
  });

  it('rejects end time before or equal to start time', () => {
    expect(calcWorkMinutes(20 * 60, 20 * 60, 0).valid).toBe(false);
    expect(calcWorkMinutes(21 * 60, 20 * 60, 0).valid).toBe(false);
  });

  it('rejects break time greater than or equal to gross duration', () => {
    expect(calcWorkMinutes(19 * 60, 20 * 60, 60).valid).toBe(false);
    expect(calcWorkMinutes(19 * 60, 20 * 60, 75).valid).toBe(false);
  });

  it('formats durations and clock strings accurately', () => {
    expect(formatMinutesToClock(25 * 60 + 5)).toBe('25:05');
    expect(formatDurationJapanese(45)).toBe('45分');
    expect(formatDurationJapanese(135)).toBe('2時間15分');
    expect(isSameYearMonth('2026-12-01', '2026-12-29')).toBe(true);
    expect(isSameYearMonth('2026-11-30', '2026-12-01')).toBe(false);
    expect(formatClockCell('19:00')).toBe('19:00');
    expect(formatClockCell("'25:30")).toBe('25:30');
    expect(formatClockCell('Sun Dec 31 1899 19:00:00 GMT+0900 (日本標準時)')).toBe('19:00');
  });
});

it('allows late-night starts and uses the Tokyo business date', () => {
  expect(START_TIME_OPTIONS.some(t => t.label === '25:30')).toBe(true);
  expect(calcWorkMinutes(1530,1680,0).workMinutes).toBe(150);
  expect(calcWorkMinutes(0,1680,0).valid).toBe(false);
  expect(getTodayIsoDate(new Date('2026-12-31T15:01:00Z'))).toBe('2027-01-01');
});
