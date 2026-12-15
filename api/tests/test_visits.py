from concurrent.futures import ThreadPoolExecutor

import pytest

MONDAY = "2026-12-14"


def visit(**changes):
    return {"doctor_id": 1, "patient": "Test Patient", "date": MONDAY, "start": 600, "duration": 30} | changes


def book(client, **changes):
    response = client.post("/visits", json=visit(**changes))
    assert response.status_code == 201, response.text
    return response.json()


def listed(client, first=MONDAY, last=MONDAY):
    return client.get("/visits", params={"from": first, "to": last}).json()


def test_health_and_doctors(client):
    assert client.get("/health").json() == {"status": "ok"}
    assert [d["id"] for d in client.get("/doctors").json()] == [1, 2, 3]


def test_books_and_lists_a_visit(client):
    created = book(client, patient="  Ana K.  ", reason="Check-up")
    assert created["patient"] == "Ana K."
    assert created["status"] == "booked"
    assert listed(client) == [created]


def test_lists_only_the_days_asked_for(client):
    book(client, date="2026-12-14")
    book(client, date="2026-12-16")
    book(client, date="2026-12-18")
    assert [v["date"] for v in listed(client, "2026-12-14", "2026-12-16")] == ["2026-12-14", "2026-12-16"]


@pytest.mark.parametrize(
    ("start", "duration"),
    [(600, 30), (615, 30), (585, 30), (585, 60)],
    ids=["same time", "starts inside", "ends inside", "surrounds it"],
)
def test_refuses_a_double_booking(client, start, duration):
    book(client)
    response = client.post("/visits", json=visit(start=start, duration=duration))
    assert response.status_code == 409
    assert response.json()["detail"] == "This doctor already has a visit at that time."
    assert len(listed(client)) == 1


def test_allows_back_to_back_visits_and_other_doctors(client):
    book(client)
    book(client, start=570)
    book(client, start=630)
    book(client, doctor_id=2)
    assert len(listed(client)) == 4


def test_only_one_of_many_simultaneous_bookings_wins(client):
    with ThreadPoolExecutor(8) as pool:
        codes = list(pool.map(lambda _: client.post("/visits", json=visit()).status_code, range(8)))
    assert sorted(codes) == [201] + [409] * 7


@pytest.mark.parametrize(
    "changes",
    [
        {"patient": "   "},
        {"date": "2026-12-19"},
        {"start": 8 * 60},
        {"start": 17 * 60 + 45},
        {"duration": 0},
        {"doctor_id": 99},
        {"status": "unknown"},
        {"strat": 600},
        {"doctor_id": 2**31 - 1},
        {"doctor_id": 2**70},
        {"patient": "a\u0000b"},
    ],
    ids=[
        "blank name",
        "weekend",
        "too early",
        "too late",
        "no length",
        "no such doctor",
        "bad status",
        "typo in field",
        "doctor number too big for a range",
        "doctor number too big for the column",
        "character PostgreSQL cannot store",
    ],
)
def test_refuses_invalid_visits(client, changes):
    assert client.post("/visits", json=visit(**changes)).status_code == 422
    assert listed(client) == []


def test_moves_a_visit_and_keeps_the_rest(client):
    created = book(client, reason="Check-up")
    response = client.patch(f"/visits/{created['id']}", json={"start": 660, "doctor_id": 2})
    assert response.status_code == 200
    assert response.json() == created | {"start": 660, "doctor_id": 2}


def test_a_refused_move_changes_nothing(client):
    book(client)
    other = book(client, start=700)
    assert client.patch(f"/visits/{other['id']}", json={"start": 600}).status_code == 409
    assert client.patch(f"/visits/{other['id']}", json={"start": 17 * 60 + 45}).status_code == 422
    assert client.patch(f"/visits/{other['id']}", json={"patient": None}).status_code == 422
    assert other in listed(client)


def test_cancelling_frees_the_time(client):
    created = book(client)
    assert client.patch(f"/visits/{created['id']}", json={"status": "cancelled"}).status_code == 200
    assert listed(client) == []
    book(client)  # The slot is free again...
    # ...so the cancelled visit cannot simply be brought back.
    assert client.patch(f"/visits/{created['id']}", json={"status": "booked"}).status_code == 409


def test_changing_an_unknown_visit(client):
    assert client.patch("/visits/12345", json={"start": 660}).status_code == 404
    assert client.patch(f"/visits/{2**70}", json={"start": 660}).status_code == 404
