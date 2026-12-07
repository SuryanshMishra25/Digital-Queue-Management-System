# Digital Queue Manager

The application uses Node.js, Express, EJS, and the SQLite database in `queue.db`.
Existing queue records are kept in place when the application starts.
The local database is intentionally excluded from GitHub because it may contain
personal information. A fresh clone creates a new, empty database on startup.

## Run locally

1. Install Node.js 22.5 or newer.
2. From this folder, run `npm install`.
3. Run `npm start`.
4. Open <http://localhost:3000>.

The admin page is at <http://localhost:3000/admin>. For local development, the
default login is `admin` / `admin123`.

Set `ADMIN_USER`, `ADMIN_PASSWORD`, and `SESSION_SECRET` in the environment
before deployment. Set `PORT` to change the default port (3000). Set
`NODE_ENV=production` when serving over HTTPS so the session cookie is secure.
Set `DATABASE_PATH` to use a different SQLite file; otherwise the existing
`queue.db` in this folder is used.

## API

- `POST /api/generate_token` — create a token (`name`, `mobile`, and `category`
  are accepted; name and mobile can be omitted).
- `GET /api/tokens` — list today's tokens; optionally filter with `?served=0`
  or `?served=1`.
- `GET /api/stats` — get today's totals.
- `POST /api/serve_token` — serve a token by `id` (admin session required).
- `POST /api/serve_next` — serve the next token by priority (admin session
  required).
