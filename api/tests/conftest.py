import os

import psycopg
import pytest
from fastapi.testclient import TestClient


@pytest.fixture(scope="session")
def client(tmp_path_factory):
    """The real app on a real PostgreSQL: the CI one when its address is set, a temporary one otherwise."""
    url = os.environ.get("TEST_DATABASE_URL")
    if url is None:
        import pixeltable_pgserver

        url = pixeltable_pgserver.get_server(tmp_path_factory.mktemp("pg")).get_uri()
    os.environ["DATABASE_URL"] = url

    from app.main import app

    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture(autouse=True)
def empty_visits(client):
    with psycopg.connect(os.environ["DATABASE_URL"]) as db:
        db.execute("TRUNCATE visits RESTART IDENTITY")
