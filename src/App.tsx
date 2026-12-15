import { useState } from 'react';
import { CalendarGrid, type Column } from './components/CalendarGrid';
import { PatientSearch } from './components/PatientSearch';
import { Toast } from './components/Toast';
import { VisitDialog } from './components/VisitDialog';
import { nextFreeSlot } from './domain/schedule';
import { DOCTORS } from './domain/seed';
import { addDays, formatDay, isWeekend, OPENS, stepWorkday, toIsoDate, workWeek } from './domain/time';
import type { Draft } from './domain/types';
import { useAppointments } from './state/useAppointments';
import { useNow } from './state/useNow';

type View = 'day' | 'week';

const openDay = (iso: string) => (isWeekend(iso) ? stepWorkday(iso, 1) : iso);

export function App() {
  const now = useNow();
  const today = toIsoDate(now);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const { appointments, notice, save, move, undo, dismiss, reset } = useAppointments(openDay(today));
  const [view, setView] = useState<View>('day');
  const [date, setDate] = useState(() => openDay(today));
  const [doctorId, setDoctorId] = useState(DOCTORS[0]!.id);
  const [editing, setEditing] = useState<Draft | null>(null);

  const week = workWeek(date);
  const columns: Column[] =
    view === 'day'
      ? DOCTORS.map((d) => ({ doctorId: d.id, date, title: d.name, subtitle: d.specialty, isToday: date === today }))
      : week.map((day) => ({
          doctorId,
          date: day,
          title: formatDay(day, { weekday: 'long' }),
          subtitle: formatDay(day, { day: 'numeric', month: 'short' }),
          isToday: day === today,
        }));

  const heading =
    view === 'day'
      ? formatDay(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
      : `${formatDay(week[0]!, { day: 'numeric', month: 'short' })} – ${formatDay(week[4]!, { day: 'numeric', month: 'short', year: 'numeric' })}`;

  const step = (direction: 1 | -1) =>
    setDate(view === 'day' ? stepWorkday(date, direction) : addDays(date, 7 * direction));

  function bookNew() {
    const blank: Draft = {
      doctorId,
      patient: '',
      reason: '',
      date,
      start: date === today ? Math.max(OPENS, nowMinutes) : OPENS,
      duration: 30,
      status: 'booked',
    };
    setEditing({ ...blank, ...(nextFreeSlot(blank, appointments) ?? { start: OPENS }) });
  }

  function saveAndShow(draft: Draft): string | null {
    const error = save(draft);
    // Follow the visit, so one booked for another day does not seem to vanish.
    if (!error && draft.status !== 'cancelled') {
      setDate(draft.date);
      setDoctorId(draft.doctorId);
    }
    return error;
  }

  return (
    <div className="app">
      <header className="top">
        <div className="brand">
          <h1>Clinic Calendar</h1>
          <span>Demo · made-up patients</span>
        </div>
        <PatientSearch
          appointments={appointments}
          onPick={(a) => {
            setDate(a.date);
            setDoctorId(a.doctorId);
            setEditing(a);
          }}
        />
        <button type="button" className="primary" onClick={bookNew}>
          New visit
        </button>
      </header>

      <nav className="toolbar" aria-label="Calendar">
        <div className="group">
          <button type="button" aria-label={`Previous ${view}`} onClick={() => step(-1)}>
            ‹
          </button>
          <button type="button" onClick={() => setDate(openDay(today))}>
            Today
          </button>
          <button type="button" aria-label={`Next ${view}`} onClick={() => step(1)}>
            ›
          </button>
        </div>
        <h2 aria-live="polite">{heading}</h2>
        {view === 'week' && (
          <select aria-label="Doctor" value={doctorId} onChange={(e) => setDoctorId(e.target.value)}>
            {DOCTORS.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        )}
        <div className="group">
          {(['day', 'week'] as const).map((v) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}>
              {v === 'day' ? 'Day' : 'Week'}
            </button>
          ))}
        </div>
      </nav>

      <main>
        <CalendarGrid
          columns={columns}
          appointments={appointments}
          nowMinutes={nowMinutes}
          onOpen={setEditing}
          onCreate={(target) => setEditing({ ...target, patient: '', reason: '', duration: 30, status: 'booked' })}
          onMove={move}
        />
      </main>

      <footer className="foot">
        <span>Click an empty time to book. Drag a visit to move it.</span>
        <button type="button" className="link" onClick={reset}>
          Restore sample data
        </button>
      </footer>

      {editing && (
        <VisitDialog
          key={editing.id ?? 'new'}
          initial={editing}
          appointments={appointments}
          onSave={saveAndShow}
          onClose={() => setEditing(null)}
        />
      )}
      <Toast notice={notice} onUndo={undo} onDismiss={dismiss} />
    </div>
  );
}
