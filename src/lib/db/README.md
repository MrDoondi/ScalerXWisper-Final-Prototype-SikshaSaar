# src/lib/db

The store. Routes do not write SQL themselves.

Planned store: SQLite through Node’s built-in sqlite, with a JSON file if that module will not open. The database file is not committed. The app must boot with no .env file and no API key.

Open drafts and committed records stay distinct. Reports read committed records only.
