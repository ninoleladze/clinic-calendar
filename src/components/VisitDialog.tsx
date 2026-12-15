import { useEffect, useRef, useState, type FormEvent } from 'react';
import { findConflict, nextFreeSlot } from '../domain/schedule';
import { DOCTORS } from '../domain/seed';
import { CLOSES, formatDay, formatTime, OPENS, parseTime, STEP } from '../domain/time';
import type { Appointment, Draft, Status } from '../domain/types';
import { STATUS_LABEL } from './status';

interface Props {
  initial: Draft;
  appointments: Appointment[];
  onSave: (draft: Draft) => string | null;
  onClose: () => void;
}

const TIMES = Array.from({ length: (CLOSES - OPENS) / STEP }, (_, i) => formatTime(OPENS + i * STEP));
const DURATIONS = [15, 30, 45, 60, 90];
const EDITABLE_STATUSES: Status[] = ['booked', 'arrived', 'completed', 'no-show'];

export function VisitDialog({ initial, appointments, onSave, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const patientInput = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const isNew = initial.id === undefined;

  useEffect(() => {
    const el = dialog.current;
    if (el && !el.open) el.showModal();
    // showModal() focuses the Close button, so this has to come after it.
    if (isNew) patientInput.current?.focus();
  }, [isNew]);

  function change(patch: Partial<Draft>) {
    setDraft((d) => ({ ...d, ...patch }));
    setError(null);
    setHint(null);
  }

  function submit(next: Draft) {
    const reason = onSave(next);
    if (reason) setError(reason);
    else onClose();
  }

  function findFreeTime() {
    if (!draft.date) return setError('Choose a date.');
    const slot = nextFreeSlot(draft, appointments);
    if (!slot) return setError('No free time in the next 60 workdays.');
    const same = slot.date === draft.date && slot.start === draft.start;
    change(slot);
    const day = formatDay(slot.date, { weekday: 'long', day: 'numeric', month: 'long' });
    setHint(same ? 'This time is free.' : `Next free time: ${day} at ${formatTime(slot.start)}.`);
  }

  const clash = draft.date ? findConflict(draft, appointments) : undefined;

  return (
    <dialog ref={dialog} className="dialog" aria-labelledby="dialog-title" onClose={onClose}>
      <form
        noValidate
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          submit(draft);
        }}
      >
        <header>
          <h2 id="dialog-title">{isNew ? 'New visit' : 'Edit visit'}</h2>
          <button type="button" className="icon" aria-label="Close" onClick={onClose}>
            ✕
          </button>
        </header>

        <label>
          Patient
          <input
            ref={patientInput}
            autoComplete="off"
            maxLength={80}
            value={draft.patient}
            onChange={(e) => change({ patient: e.target.value })}
          />
        </label>
        <label>
          Reason
          <input
            autoComplete="off"
            maxLength={120}
            placeholder="Optional"
            value={draft.reason}
            onChange={(e) => change({ reason: e.target.value })}
          />
        </label>
        <label>
          Doctor
          <select value={draft.doctorId} onChange={(e) => change({ doctorId: e.target.value })}>
            {DOCTORS.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} · {d.specialty}
              </option>
            ))}
          </select>
        </label>

        <div className="row">
          <label className="wide">
            Date
            <input type="date" value={draft.date} onChange={(e) => change({ date: e.target.value })} />
          </label>
          <label>
            Start
            <select value={formatTime(draft.start)} onChange={(e) => change({ start: parseTime(e.target.value) })}>
              {TIMES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label>
            Length
            <select value={draft.duration} onChange={(e) => change({ duration: Number(e.target.value) })}>
              {DURATIONS.map((d) => (
                <option key={d} value={d}>
                  {d} min
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="slot-help">
          <button type="button" className="link" onClick={findFreeTime}>
            Find next free time
          </button>
          <span role="status">{hint ?? (clash ? 'This time is taken.' : '')}</span>
        </div>

        {!isNew && (
          <fieldset>
            <legend>Status</legend>
            {EDITABLE_STATUSES.map((s) => (
              <label key={s} className="chip">
                <input type="radio" name="status" checked={draft.status === s} onChange={() => change({ status: s })} />
                {STATUS_LABEL[s]}
              </label>
            ))}
          </fieldset>
        )}

        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}

        <footer>
          {!isNew && (
            // Cancels the visit as it was saved, not with half-finished edits from the form.
            <button type="button" className="danger" onClick={() => submit({ ...initial, status: 'cancelled' })}>
              Cancel visit
            </button>
          )}
          <button type="submit" className="primary">
            {isNew ? 'Book visit' : 'Save changes'}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
