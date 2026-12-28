# Quote Generator with History

This is my Task 4 project for the VirtualWorks Full Stack Development internship. The backend fetches a random quote from an external API, saves it to SQLite history, and the frontend shows the latest quote plus the last 10 saved quotes.

![Quote generator screenshot](screenshots/quote-generator.png)

## Built with

- Python + Flask
- `requests` (external API call with timeout)
- SQLite (`sqlite3`)
- Vanilla HTML, CSS, and JavaScript (`fetch()`)

## Project structure

```text
quote-generator-history/
  app.py
  requirements.txt
  static/
    index.html
    style.css
    app.js
    favicon.svg
  tests/
    mock_quotes_api.py
  screenshots/
    quote-generator.png
```

## Run it locally

### Windows (PowerShell)

```powershell
python -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
.\.venv\Scripts\python app.py
```

### macOS / Linux

```bash
python -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python app.py
```

Open http://127.0.0.1:5000.

To point the app at the local mock API (useful for testing), set `QUOTES_API` before starting:

```powershell
$env:QUOTES_API = "http://127.0.0.1:5055/quotes/random"
.\.venv\Scripts\python app.py
```

## API

| Method | Route | What it does |
|---|---|---|
| `GET` | `/api/quote` | Fetches a quote from the upstream API, saves it (no duplicates), returns the quote + last 10 history |
| `GET` | `/api/history` | Returns the last 10 saved quotes |

If the upstream quote API fails (timeout, bad JSON, non-200), `/api/quote` returns `502` with a friendly JSON error and still includes the saved history so the page can keep showing it.

## How I tested

I used the provided mock API (`tests/mock_quotes_api.py`) and ran the task test plan:

| # | Mock mode | What I checked | Result |
|---|---|---|---|
| 1 | normal (`python tests/mock_quotes_api.py`) | New quote returns a quote and history grows (newest first) | Passed |
| 2 | `--fail 1` | `/api/quote` returns 502 with friendly error; history still returned | Passed |
| 3 | `--slow 8` | Request times out (5s) and returns friendly 502, not a hang | Passed |
| 4 | `--repeat` | Repeated pulls do not create duplicate history rows (max 3 unique quotes) | Passed |
| 5 | `--bad-json` | Bad upstream response returns friendly 502, no crash | Passed |
| 6 | restart app | History still present after restart | Passed |
| 7 | normal, many pulls | History endpoint returns only the last 10 | Passed |

I also ran a quick real-API check against `https://dummyjson.com/quotes/random` (default) and confirmed the quote is saved and displayed.

## Notes

- Upstream requests use `requests.get(..., timeout=5)`.
- History is stored in a SQLite table with `UNIQUE(text, author)` and `INSERT OR IGNORE` to avoid duplicates.
- `quotes.db` is a local runtime file and is ignored by git.
