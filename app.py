"""Quote Generator with History - fetches a random quote and keeps the last ten.

Run locally:
    python -m venv .venv
    .venv\\Scripts\\python -m pip install -r requirements.txt   (Windows)
    .venv/bin/python -m pip install -r requirements.txt        (macOS / Linux)
    .venv\\Scripts\\python app.py                               (or .venv/bin/python app.py)

Then open http://127.0.0.1:5000. Set PORT to use a different port.

By default the app calls https://dummyjson.com/quotes/random. To try it against the
practice API in tests/mock_quotes_api.py, set QUOTES_API first:
    PowerShell:     $env:QUOTES_API = "http://127.0.0.1:5055/quotes/random"
    macOS / Linux:  export QUOTES_API="http://127.0.0.1:5055/quotes/random"
"""
import os
import sqlite3
from contextlib import closing
from pathlib import Path

import requests
from flask import Flask, jsonify

QUOTES_API = os.environ.get("QUOTES_API", "https://dummyjson.com/quotes/random")
TIMEOUT_SECONDS = 5
DB_PATH = Path(__file__).resolve().with_name("quotes.db")

app = Flask(__name__)
app.json.sort_keys = False


def get_db():
    conn = sqlite3.connect(DB_PATH, timeout=10)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    with closing(get_db()) as conn, conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS history (
                id INTEGER PRIMARY KEY,
                text TEXT NOT NULL,
                author TEXT NOT NULL,
                fetched_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                UNIQUE (text, author)
            )
            """
        )


def fetch_quote():
    """Fetch one quote from the upstream API and return {"text", "author"}.

    Raises requests.RequestException or ValueError if the API cannot be reached,
    returns an error status, sends invalid JSON, or leaves out a field.
    """
    response = requests.get(
        QUOTES_API,
        timeout=TIMEOUT_SECONDS,
        headers={"Accept": "application/json", "User-Agent": "quote-generator-history/1.0"},
    )
    response.raise_for_status()
    data = response.json()

    if not isinstance(data, dict):
        raise ValueError("Quotes API returned an unexpected response.")

    text = data.get("quote")
    author = data.get("author")
    if not isinstance(text, str) or not text.strip() or not isinstance(author, str) or not author.strip():
        raise ValueError("Quotes API returned a quote without text or author.")

    return {"text": text.strip(), "author": author.strip()}


def save_quote(quote):
    """Save the quote if it is new. Returns True when a row was added."""
    with closing(get_db()) as conn, conn:
        cursor = conn.execute(
            "INSERT OR IGNORE INTO history (text, author) VALUES (?, ?)",
            (quote["text"], quote["author"]),
        )
    return cursor.rowcount == 1


def last_quotes(limit=10):
    with closing(get_db()) as conn:
        rows = conn.execute(
            "SELECT id, text, author, fetched_at FROM history ORDER BY id DESC LIMIT ?",
            (limit,),
        ).fetchall()
    return [dict(row) for row in rows]


@app.get("/")
def home():
    return app.send_static_file("index.html")


@app.get("/api/quote")
def new_quote():
    try:
        quote = fetch_quote()
    except (requests.RequestException, ValueError) as err:
        app.logger.warning("Quotes API failed: %s", err)
        return (
            jsonify(
                {
                    "error": "We could not fetch a quote right now. Please try again in a moment.",
                    "history": last_quotes(),
                }
            ),
            502,
        )

    added = save_quote(quote)
    return jsonify({"quote": quote, "added": added, "history": last_quotes()})


@app.get("/api/history")
def history():
    return jsonify(last_quotes())


init_db()

if __name__ == "__main__":
    app.run(debug=True, port=int(os.environ.get("PORT", "5000")))
