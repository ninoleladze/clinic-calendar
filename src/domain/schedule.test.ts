import { describe, expect, it } from 'vitest';
import { findConflict, nextFreeSlot, validate } from './schedule';
import { DOCTORS, seedAppointments } from './seed';
import type { Appointment, Draft } from './types';

const MONDAY = '2026-12-14';
const FRIDAY = '2026-12-18';

const visit = (over: Partial<Appointment> = {}): Appointment => ({
  id: 'a',
  doctorId: 'd1',
  patient: 'Test Patient',
  reason: '',
  date: MONDAY,
  start: 600,
  duration: 30,
  status: 'booked',
  ...over,
});

const draft = (over: Partial<Draft> = {}): Draft => ({ ...visit(), id: undefined, ...over });

describe('findConflict', () => {
  const booked = [visit()]; // 10:00-10:30

  it.each([
    ['same time', 600, 30],
    ['starts inside', 615, 30],
    ['ends inside', 585, 30],
    ['surrounds it', 585, 60],
  ])('finds a clash when the new visit %s', (_name, start, duration) => {
    expect(findConflict(draft({ start, duration }), booked)?.id).toBe('a');
  });

  it('allows back-to-back visits', () => {
    expect(findConflict(draft({ start: 570 }), booked)).toBeUndefined();
    expect(findConflict(draft({ start: 630 }), booked)).toBeUndefined();
  });

  it('ignores other doctors, other days, cancelled visits and the visit itself', () => {
    expect(findConflict(draft({ doctorId: 'd2' }), booked)).toBeUndefined();
    expect(findConflict(draft({ date: '2026-12-15' }), booked)).toBeUndefined();
    expect(findConflict(draft(), [visit({ status: 'cancelled' })])).toBeUndefined();
    expect(findConflict(visit(), booked)).toBeUndefined();
  });
});

describe('validate', () => {
  it('accepts a visit that ends exactly at closing time', () => {
    expect(validate(draft({ start: 17 * 60 + 30 }), [])).toBeNull();
  });

  it.each([
    ['a blank name', { patient: '   ' }, /name/],
    ['a weekend', { date: '2026-12-19' }, /weekends/],
    ['a start before opening', { start: 8 * 60 }, /between/],
    ['an end after closing', { start: 17 * 60 + 45 }, /between/],
    ['an empty time', { start: Number.NaN }, /start time/],
  ])('rejects %s', (_name, over, message) => {
    expect(validate(draft(over), [])).toMatch(message);
  });

  it('names the patient who holds the slot', () => {
    expect(validate(draft(), [visit({ patient: 'Ana K.' })])).toBe('Ana K. is already booked 10:00–10:30.');
  });
});

describe('nextFreeSlot', () => {
  it('keeps the requested time when it is free', () => {
    expect(nextFreeSlot(draft(), [])).toEqual({ date: MONDAY, start: 600 });
  });

  it('skips over visits that follow each other', () => {
    const all = [visit(), visit({ id: 'b', start: 630 })];
    expect(nextFreeSlot(draft(), all)).toEqual({ date: MONDAY, start: 660 });
  });

  it('does not offer a gap that is too short', () => {
    const all = [visit(), visit({ id: 'b', start: 645 })]; // free 10:30-10:45 only
    expect(nextFreeSlot(draft(), all)).toEqual({ date: MONDAY, start: 675 });
  });

  it('moves from a full Friday to Monday morning', () => {
    const all = [visit({ date: FRIDAY, start: 540, duration: 540 })];
    expect(nextFreeSlot(draft({ date: FRIDAY }), all)).toEqual({ date: '2026-12-21', start: 540 });
  });
});

describe('sample data', () => {
  it.each(['2026-12-14', '2026-12-16', '2026-12-19', '2026-12-20'])('has no invalid visit when opened on %s', (today) => {
    const all = seedAppointments(today);
    for (const a of all) {
      expect(validate(a, all)).toBeNull();
      expect(DOCTORS.some((d) => d.id === a.doctorId)).toBe(true);
    }
  });
});
