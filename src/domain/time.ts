export const OPENS = 9 * 60;
export const CLOSES = 18 * 60;
export const STEP = 15;

const pad = (n: number) => String(n).padStart(2, '0');

export function toIsoDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Local midnight. `new Date('2026-01-05')` would be UTC and can land on the day before. */
export function fromIsoDate(iso: string): Date {
  const [y = 1970, m = 1, d = 1] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(iso: string, days: number): string {
  const date = fromIsoDate(iso);
  date.setDate(date.getDate() + days);
  return toIsoDate(date);
}

export function isWeekend(iso: string): boolean {
  const day = fromIsoDate(iso).getDay();
  return day === 0 || day === 6;
}

/** Monday to Friday of the week that contains the given day. */
export function workWeek(iso: string): string[] {
  const day = fromIsoDate(iso).getDay();
  const monday = addDays(iso, day === 0 ? -6 : 1 - day);
  return [0, 1, 2, 3, 4].map((i) => addDays(monday, i));
}

/** The next (or previous) day the clinic is open. */
export function stepWorkday(iso: string, direction: 1 | -1): string {
  let next = addDays(iso, direction);
  while (isWeekend(next)) next = addDays(next, direction);
  return next;
}

export function formatTime(minutes: number): string {
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

export function parseTime(value: string): number {
  const [h = 0, m = 0] = value.split(':').map(Number);
  return h * 60 + m;
}

export function snap(minutes: number): number {
  return Math.round(minutes / STEP) * STEP;
}

export function formatDay(iso: string, options: Intl.DateTimeFormatOptions): string {
  return fromIsoDate(iso).toLocaleDateString('en-GB', options);
}
