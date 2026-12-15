import { CLOSES, formatTime, isWeekend, OPENS, STEP, stepWorkday } from './time';
import type { Appointment, Draft } from './types';

type Slot = Pick<Draft, 'id' | 'doctorId' | 'date' | 'start' | 'duration'>;

/** The appointment that already occupies this doctor's time, if there is one. */
export function findConflict(slot: Slot, all: Appointment[]): Appointment | undefined {
  return all.find(
    (a) =>
      a.id !== slot.id &&
      a.status !== 'cancelled' &&
      a.doctorId === slot.doctorId &&
      a.date === slot.date &&
      // Back-to-back visits are fine: 10:00-10:30 does not clash with 10:30-11:00.
      slot.start < a.start + a.duration &&
      a.start < slot.start + slot.duration,
  );
}

/** Why this appointment cannot be saved, or null when it can. */
export function validate(draft: Draft, all: Appointment[]): string | null {
  if (!draft.patient.trim()) return 'Enter the patient’s name.';
  if (!draft.date) return 'Choose a date.';
  if (isWeekend(draft.date)) return 'The clinic is closed at weekends.';
  if (!Number.isFinite(draft.start)) return 'Choose a start time.';
  if (draft.start < OPENS || draft.start + draft.duration > CLOSES) {
    return `Visits must fit between ${formatTime(OPENS)} and ${formatTime(CLOSES)}.`;
  }
  if (draft.status === 'cancelled') return null;
  const clash = findConflict(draft, all);
  if (clash) {
    return `${clash.patient} is already booked ${formatTime(clash.start)}–${formatTime(clash.start + clash.duration)}.`;
  }
  return null;
}

const SEARCH_DAYS = 60;

/** The first free slot at or after the given one, moving on to later workdays when a day is full. */
export function nextFreeSlot(slot: Slot, all: Appointment[]): { date: string; start: number } | null {
  let date = isWeekend(slot.date) ? stepWorkday(slot.date, 1) : slot.date;
  let start = date === slot.date ? Math.max(OPENS, Math.ceil(slot.start / STEP) * STEP) : OPENS;

  for (let day = 0; day < SEARCH_DAYS; day++) {
    while (start + slot.duration <= CLOSES) {
      const clash = findConflict({ ...slot, date, start }, all);
      if (!clash) return { date, start };
      start = Math.ceil((clash.start + clash.duration) / STEP) * STEP;
    }
    date = stepWorkday(date, 1);
    start = OPENS;
  }
  return null;
}
