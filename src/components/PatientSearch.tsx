import { useState } from 'react';
import { DOCTORS } from '../domain/seed';
import { formatDay, formatTime } from '../domain/time';
import type { Appointment } from '../domain/types';

interface Props {
  appointments: Appointment[];
  onPick: (appointment: Appointment) => void;
}

const MAX_RESULTS = 6;

export function PatientSearch({ appointments, onPick }: Props) {
  const [query, setQuery] = useState('');
  const text = query.trim().toLowerCase();
  const matches = text
    ? appointments
        .filter((a) => a.status !== 'cancelled' && a.patient.toLowerCase().includes(text))
        .sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start)
    : [];

  return (
    <div className="search" onKeyDown={(e) => e.key === 'Escape' && setQuery('')}>
      <input
        type="search"
        aria-label="Find a patient"
        placeholder="Find a patient"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {text && (
        <ul aria-label="Search results">
          {matches.slice(0, MAX_RESULTS).map((a) => (
            <li key={a.id}>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  onPick(a);
                }}
              >
                <b>{a.patient}</b>
                <span>
                  {formatDay(a.date, { weekday: 'short', day: 'numeric', month: 'short' })}, {formatTime(a.start)} ·{' '}
                  {DOCTORS.find((d) => d.id === a.doctorId)?.name}
                </span>
              </button>
            </li>
          ))}
          {matches.length === 0 && <li className="empty">No visits found for “{query.trim()}”.</li>}
          {matches.length > MAX_RESULTS && (
            <li className="empty">{matches.length - MAX_RESULTS} more. Keep typing to narrow it down.</li>
          )}
        </ul>
      )}
    </div>
  );
}
