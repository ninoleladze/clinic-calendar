# Clinic Calendar API

A small visits API: FastAPI, PostgreSQL and plain SQL through psycopg.

| Request | What it does |
|---|---|
| `GET /doctors` | All doctors |
| `GET /visits?from=2026-12-14&to=2026-12-18` | Visits in a range of days, without cancelled ones |
| `POST /visits` | Books a visit. `409` when the doctor is busy, `422` when the data is wrong |
| `PATCH /visits/{id}` | Moves, edits or cancels a visit |
| `GET /health` | Checks the database connection |

## Run it

```bash
cd api
python -m venv .venv
.venv/Scripts/activate        # Linux and macOS: source .venv/bin/activate
pip install -e ".[dev]"
python -m app.dev
```

Open http://localhost:8000/docs to try every request in the browser. No database to install: without
`DATABASE_URL`, `app.dev` starts its own small PostgreSQL and keeps the data in `api/.pgdata`.

```bash
pytest
```

## How double bookings are stopped

Checking "is this time free?" and then saving is not enough: two receptionists can both get "yes" before
either one saves. So the rule lives in the database, as an exclusion constraint in
[`app/schema.sql`](app/schema.sql).

That alone kept the data right, but under load PostgreSQL reported deadlocks, because simultaneous
bookings waited for each other. Bookings now lock the doctor's row first and wait in line. A test sends
eight identical bookings at once and expects one `201` and seven `409`.

## Limits

There is no sign-in, so this is for made-up data only. The React app does not use the API yet.
