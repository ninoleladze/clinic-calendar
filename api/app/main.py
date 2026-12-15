"""Visits API for the clinic calendar."""

import datetime as dt
import os
from collections.abc import Iterator
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated, Any

from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.exceptions import RequestValidationError
from psycopg import Connection
from psycopg.errors import DataError, DeadlockDetected, ExclusionViolation, ForeignKeyViolation
from psycopg.rows import DictRow, dict_row
from psycopg_pool import ConnectionPool
from pydantic import ValidationError

from .models import Doctor, Visit, VisitIn, VisitPatch

SCHEMA = (Path(__file__).parent / "schema.sql").read_text(encoding="utf-8")
COLUMNS = "id, doctor_id, patient, reason, date, start, duration, status"


@asynccontextmanager
async def lifespan(app: FastAPI):
    with ConnectionPool(os.environ["DATABASE_URL"], kwargs={"row_factory": dict_row}) as pool:
        with pool.connection() as db:
            db.execute(SCHEMA)
        app.state.pool = pool
        yield


app = FastAPI(title="Clinic Calendar API", version="1.0.0", lifespan=lifespan)


def get_db(request: Request) -> Iterator[Connection[DictRow]]:
    """One connection per request: committed when the request succeeds, rolled back when it fails."""
    with request.app.state.pool.connection() as db:
        yield db


# scope="function" commits before the answer is sent, so "201 Created" is never a false promise.
Db = Annotated[Connection[DictRow], Depends(get_db, scope="function")]


def write(db: Connection[DictRow], sql: str, values: dict[str, Any]) -> DictRow:
    """Runs an INSERT or UPDATE and turns the database's refusals into readable answers."""
    try:
        # Bookings for one doctor wait in line here. Without this, several at once can each wait for
        # the other to finish, and PostgreSQL has to break the deadlock with an error.
        db.execute("SELECT 1 FROM doctors WHERE id = %(doctor_id)s FOR NO KEY UPDATE", values)
        row = db.execute(sql, values).fetchone()
    except ExclusionViolation as error:
        raise HTTPException(409, "This doctor already has a visit at that time.") from error
    except ForeignKeyViolation as error:
        raise HTTPException(422, "There is no such doctor.") from error
    except DeadlockDetected as error:
        # Still possible when two visits trade places between doctors at the same moment.
        raise HTTPException(409, "Someone else is changing these visits. Try again.") from error
    except DataError as error:
        # For example a number too big for its column, or a character PostgreSQL cannot store.
        raise HTTPException(422, "One of the values cannot be stored.") from error
    assert row is not None  # both statements end with RETURNING
    return row


@app.get("/health")
def health(db: Db) -> dict[str, str]:
    db.execute("SELECT 1")
    return {"status": "ok"}


@app.get("/doctors", response_model=list[Doctor])
def list_doctors(db: Db):
    return db.execute("SELECT id, name, specialty FROM doctors ORDER BY id").fetchall()


@app.get("/visits", response_model=list[Visit])
def list_visits(
    db: Db,
    first: Annotated[dt.date, Query(alias="from", description="First day, included")],
    last: Annotated[dt.date, Query(alias="to", description="Last day, included")],
):
    """Visits in a range of days. Cancelled ones are left out."""
    return db.execute(
        f"""SELECT {COLUMNS} FROM visits
            WHERE date BETWEEN %s AND %s AND status <> 'cancelled'
            ORDER BY date, start, doctor_id""",
        (first, last),
    ).fetchall()


@app.post("/visits", response_model=Visit, status_code=201)
def book_visit(visit: VisitIn, db: Db):
    return write(
        db,
        f"""INSERT INTO visits (doctor_id, patient, reason, date, start, duration, status)
            VALUES (%(doctor_id)s, %(patient)s, %(reason)s, %(date)s, %(start)s, %(duration)s, %(status)s)
            RETURNING {COLUMNS}""",
        visit.model_dump(),
    )


@app.patch("/visits/{visit_id}", response_model=Visit)
def change_visit(visit_id: int, patch: VisitPatch, db: Db):
    """Moves or edits a visit. To cancel one, set its status to "cancelled"."""
    # FOR UPDATE makes a second edit of the same visit wait, so neither is lost.
    current = db.execute(f"SELECT {COLUMNS} FROM visits WHERE id = %s FOR UPDATE", (visit_id,)).fetchone()
    if current is None:
        raise HTTPException(404, "Visit not found.")
    del current["id"]

    try:
        # The result has to pass the same rules as a new visit, not just the changed fields.
        changed = VisitIn.model_validate(current | patch.model_dump(exclude_unset=True))
    except ValidationError as error:
        raise RequestValidationError(error.errors()) from error

    return write(
        db,
        f"""UPDATE visits SET doctor_id = %(doctor_id)s, patient = %(patient)s, reason = %(reason)s,
                date = %(date)s, start = %(start)s, duration = %(duration)s, status = %(status)s
            WHERE id = %(id)s
            RETURNING {COLUMNS}""",
        {**changed.model_dump(), "id": visit_id},
    )
