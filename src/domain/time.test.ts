import { expect, it } from 'vitest';
import { addDays, formatTime, parseTime, snap, stepWorkday, workWeek } from './time';

it('finds Monday to Friday, also from a Sunday', () => {
  const week = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'];
  expect(workWeek('2026-12-16')).toEqual(week);
  expect(workWeek('2026-12-20')).toEqual(week);
});

it('crosses month and year ends', () => {
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
});

it('steps over the weekend in both directions', () => {
  expect(stepWorkday('2026-12-18', 1)).toBe('2026-12-21');
  expect(stepWorkday('2026-12-21', -1)).toBe('2026-12-18');
});

it('converts and snaps times', () => {
  expect(formatTime(545)).toBe('09:05');
  expect(parseTime('09:05')).toBe(545);
  expect(snap(607)).toBe(600);
  expect(snap(608)).toBe(615);
});
