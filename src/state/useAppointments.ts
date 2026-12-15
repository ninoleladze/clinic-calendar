import { useEffect, useState } from 'react';
import { validate } from '../domain/schedule';
import { seedAppointments } from '../domain/seed';
import { formatDay, formatTime } from '../domain/time';
import type { Appointment, Draft } from '../domain/types';

const STORAGE_KEY = 'clinic-calendar:v1';

export interface Notice {
  id: number;
  text: string;
  kind: 'done' | 'error';
  /** The list to go back to when the user presses Undo. */
  before?: Appointment[];
}

function load(today: string): Appointment[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (Array.isArray(saved)) return saved as Appointment[];
  } catch {
    // Unreadable or blocked storage: fall back to the sample data.
  }
  return seedAppointments(today);
}

const when = (a: Pick<Appointment, 'date' | 'start'>) =>
  `${formatDay(a.date, { weekday: 'short', day: 'numeric', month: 'short' })}, ${formatTime(a.start)}`;

export function useAppointments(today: string) {
  const [appointments, setAppointments] = useState(() => load(today));
  const [notice, setNotice] = useState<Notice | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(appointments));
    } catch {
      // Private mode or full storage: the calendar still works until the tab is closed.
    }
  }, [appointments]);

  const notify = (text: string, kind: Notice['kind'], before?: Appointment[]) =>
    setNotice({ id: Date.now(), text, kind, before });

  function commit(next: Appointment[], text: string) {
    setAppointments(next);
    notify(text, 'done', appointments);
  }

  /** Adds or updates a visit. Returns the reason when it is refused. */
  function save(draft: Draft): string | null {
    const error = validate(draft, appointments);
    if (error) return error;

    const clean = { ...draft, patient: draft.patient.trim(), reason: draft.reason.trim() };
    if (draft.id) {
      const id = draft.id;
      const text =
        draft.status === 'cancelled' ? `Cancelled ${clean.patient}’s visit` : `Saved ${clean.patient}, ${when(clean)}`;
      commit(
        appointments.map((a) => (a.id === id ? { ...clean, id } : a)),
        text,
      );
    } else {
      commit([...appointments, { ...clean, id: crypto.randomUUID() }], `Booked ${clean.patient}, ${when(clean)}`);
    }
    return null;
  }

  function move(appointment: Appointment, to: Pick<Appointment, 'doctorId' | 'date' | 'start'>) {
    const moved = { ...appointment, ...to };
    const error = validate(moved, appointments);
    if (error) return notify(`Not moved. ${error}`, 'error');
    commit(
      appointments.map((a) => (a.id === moved.id ? moved : a)),
      `Moved ${moved.patient} to ${when(moved)}`,
    );
  }

  function undo() {
    if (notice?.before) setAppointments(notice.before);
    setNotice(null);
  }

  return {
    appointments,
    notice,
    save,
    move,
    undo,
    dismiss: () => setNotice(null),
    reset: () => commit(seedAppointments(today), 'Sample data restored'),
  };
}
