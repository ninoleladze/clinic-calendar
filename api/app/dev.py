"""Runs the API on your own computer: python -m app.dev

Without DATABASE_URL it starts a small PostgreSQL by itself and keeps its data in api/.pgdata.
"""

import os
from pathlib import Path

import uvicorn


def main() -> None:
    if "DATABASE_URL" not in os.environ:
        import pixeltable_pgserver

        server = pixeltable_pgserver.get_server(Path(__file__).parents[1] / ".pgdata")
        os.environ["DATABASE_URL"] = server.get_uri()
    uvicorn.run("app.main:app", port=int(os.environ.get("PORT", "8000")))


if __name__ == "__main__":
    main()
