# Clinic Calendar

A front-desk calendar for a small clinic: book, move and cancel visits for three doctors.
Built with React 19 and TypeScript. All doctors and patients are made up.

**Live demo:** https://ninoleladze.github.io/clinic-calendar/

![Day view with three doctors side by side](docs/day.png)

## What it does

- **Day view** shows all doctors side by side. **Week view** shows one doctor, Monday to Friday.
- **Book** by clicking an empty time, or press *New visit* to start from the first free slot.
- **Move** a visit by dragging it to another time, doctor or day. The preview turns red when the time is taken.
- **No double bookings.** The form and drag-and-drop use the same check, and the message says who holds the slot.
- **Find next free time** looks past full days and weekends.
- **Undo** for every change, including cancelling a visit.
- **Find a patient** across all days.
- Works on phones and with a keyboard.

## Run it

```bash
npm install
npm run dev
npm test
```

## How it is organised

| Folder | What is inside |
|---|---|
| `src/domain` | Scheduling rules as plain functions: overlaps, opening hours, next free slot. No React. |
| `src/state` | `useAppointments` keeps the list, saves it in the browser and handles Undo. |
| `src/components` | The grid, the visit form, search and messages. |

A few decisions:

- **Times are minutes after midnight and dates are plain `YYYY-MM-DD` text.** A clinic works in its own local time, so this avoids time-zone shifts.
- **No state library or calendar package.** One hook and CSS grid are enough at this size.
- **On touch screens, dragging scrolls the calendar.** Visits are moved from the form instead, so nobody moves one by accident.

## Limits

The live demo has no server: visits are saved only in your own browser, so two receptionists would not
see each other's changes. The [`api`](api) folder holds the first step towards that, a FastAPI and
PostgreSQL service where the database itself refuses double bookings. The two are not connected yet.
