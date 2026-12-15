import { useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { findConflict } from '../domain/schedule';
import { CLOSES, formatTime, OPENS, snap, STEP } from '../domain/time';
import type { Appointment } from '../domain/types';
import { STATUS_LABEL } from './status';

export interface Column {
  doctorId: string;
  date: string;
  title: string;
  subtitle: string;
  isToday: boolean;
}

export type Target = Pick<Appointment, 'doctorId' | 'date' | 'start'>;

interface Props {
  columns: Column[];
  appointments: Appointment[];
  nowMinutes: number;
  onOpen: (appointment: Appointment) => void;
  onCreate: (target: Target) => void;
  onMove: (appointment: Appointment, target: Target) => void;
}

interface Drag {
  appointment: Appointment;
  /** Where inside the card the pointer grabbed it, in pixels. */
  grabY: number;
  fromX: number;
  fromY: number;
  /** Null until the pointer has moved far enough to count as a drag. */
  target: Target | null;
}

const PX_PER_MINUTE = 1.4;
const DRAG_THRESHOLD = 5;
const HOURS = Array.from({ length: (CLOSES - OPENS) / 60 }, (_, i) => OPENS + i * 60);

const place = (start: number, duration: number): CSSProperties => ({
  top: (start - OPENS) * PX_PER_MINUTE,
  height: duration * PX_PER_MINUTE - 2,
});

export function CalendarGrid({ columns, appointments, nowMinutes, onOpen, onCreate, onMove }: Props) {
  const columnRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [drag, setDrag] = useState<Drag | null>(null);
  const suppressClick = useRef(false);

  function targetAt(x: number, cardTop: number, duration: number): Target | null {
    const index = columnRefs.current.findIndex((el) => {
      const box = el?.getBoundingClientRect();
      return box && x >= box.left && x < box.right;
    });
    const column = columns[index];
    const box = columnRefs.current[index]?.getBoundingClientRect();
    if (!column || !box) return null;
    const start = snap(OPENS + (cardTop - box.top) / PX_PER_MINUTE);
    return {
      doctorId: column.doctorId,
      date: column.date,
      start: Math.min(Math.max(start, OPENS), CLOSES - duration),
    };
  }

  function startDrag(e: PointerEvent<HTMLButtonElement>, appointment: Appointment) {
    suppressClick.current = false;
    // On touch screens a drag scrolls the calendar; moving a visit is done in its form.
    if (e.button !== 0 || e.pointerType === 'touch') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const grabY = e.clientY - e.currentTarget.getBoundingClientRect().top;
    setDrag({ appointment, grabY, fromX: e.clientX, fromY: e.clientY, target: null });
  }

  function continueDrag(e: PointerEvent) {
    if (!drag) return;
    const distance = Math.hypot(e.clientX - drag.fromX, e.clientY - drag.fromY);
    if (!drag.target && distance < DRAG_THRESHOLD) return;
    const target = targetAt(e.clientX, e.clientY - drag.grabY, drag.appointment.duration);
    if (target) setDrag({ ...drag, target });
  }

  function endDrag() {
    if (!drag) return;
    const { appointment, target } = drag;
    setDrag(null);
    if (!target) return; // It was a click.
    suppressClick.current = true;
    const changed =
      target.start !== appointment.start ||
      target.date !== appointment.date ||
      target.doctorId !== appointment.doctorId;
    if (changed) onMove(appointment, target);
  }

  const ghost = drag?.target ? { ...drag.appointment, ...drag.target } : null;
  const ghostClashes = ghost !== null && findConflict(ghost, appointments) !== undefined;

  return (
    <div className="grid-scroll">
      <div className="grid" style={{ '--columns': columns.length } as CSSProperties}>
        <div className="corner" />
        {columns.map((c) => (
          <div key={`${c.doctorId}-${c.date}`} className={c.isToday ? 'col-head is-today' : 'col-head'}>
            <strong>{c.title}</strong>
            <span>{c.subtitle}</span>
          </div>
        ))}

        <div className="hours" aria-hidden="true">
          {HOURS.map((h) => (
            <span key={h} style={{ height: 60 * PX_PER_MINUTE }}>
              {formatTime(h)}
            </span>
          ))}
        </div>

        {columns.map((column, i) => {
          const visits = appointments
            .filter((a) => a.doctorId === column.doctorId && a.date === column.date && a.status !== 'cancelled')
            .sort((a, b) => a.start - b.start);
          const showGhost = ghost && ghost.doctorId === column.doctorId && ghost.date === column.date;

          return (
            <div
              key={`${column.doctorId}-${column.date}`}
              ref={(el) => {
                columnRefs.current[i] = el;
              }}
              className="column"
              role="group"
              aria-label={`${column.title}, ${column.subtitle}`}
              style={{ height: (CLOSES - OPENS) * PX_PER_MINUTE, '--hour': `${60 * PX_PER_MINUTE}px` } as CSSProperties}
              onClick={(e) => {
                if (e.target !== e.currentTarget) return;
                const y = e.clientY - e.currentTarget.getBoundingClientRect().top;
                const start = OPENS + Math.floor(y / PX_PER_MINUTE / STEP) * STEP;
                onCreate({ doctorId: column.doctorId, date: column.date, start });
              }}
            >
              {visits.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  className={`visit ${a.status}${drag?.target && drag.appointment.id === a.id ? ' is-dragging' : ''}`}
                  style={place(a.start, a.duration)}
                  aria-label={`${a.patient}, ${formatTime(a.start)} to ${formatTime(a.start + a.duration)}, ${STATUS_LABEL[a.status]}`}
                  onPointerDown={(e) => startDrag(e, a)}
                  onPointerMove={continueDrag}
                  onPointerUp={endDrag}
                  onPointerCancel={() => setDrag(null)}
                  onClick={() => {
                    if (suppressClick.current) suppressClick.current = false;
                    else onOpen(a);
                  }}
                >
                  <span className="visit-line">
                    <b>{a.patient}</b>
                    <time>{formatTime(a.start)}</time>
                  </span>
                  {a.duration >= 30 && (
                    <span className="visit-reason">{a.status === 'booked' ? a.reason : STATUS_LABEL[a.status]}</span>
                  )}
                </button>
              ))}

              {showGhost && (
                <div className={ghostClashes ? 'ghost clashes' : 'ghost'} style={place(ghost.start, ghost.duration)}>
                  {formatTime(ghost.start)}–{formatTime(ghost.start + ghost.duration)}
                  {ghostClashes && ' · taken'}
                </div>
              )}

              {column.isToday && nowMinutes >= OPENS && nowMinutes <= CLOSES && (
                <div className="now" style={{ top: (nowMinutes - OPENS) * PX_PER_MINUTE }} />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
