# TimeTrack — API Server

Express + SQLite + JWT backend.

## Run locally

```bash
# 1. Install deps
npm install

# 2. Seed the database (creates admin user + sample projects)
npm run seed

# 3. Start the dev server (hot-reload)
npm run dev
```

Server runs on http://localhost:3001

## Default credentials (after seed)

- **Email:** admin@example.com
- **Password:** password123

The first user to register automatically becomes admin.
Additional users can self-register on the login screen.

## Environment variables

Copy `.env.example` to `.env` and change `JWT_SECRET` in production.
