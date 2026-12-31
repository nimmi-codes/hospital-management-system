# Hospital Management System

MERN application. Specification: `docs/Hospital_system.pdf`. Project rules: `docs/RULES.md`.

## Setup

Needs Node.js 22 or later and a MongoDB Atlas cluster.

```sh
npm install
cp .env.example .env   # then fill in .env
npm run seed           # creates the first Administrator
```

## Run

| Command | What it does |
| --- | --- |
| `npm run dev` | Development: open http://localhost:5173 |
| `npm run build` then `npm start` | Production: Express serves the app and the API on `PORT` |
| `npm test` | Automated tests, on your Atlas cluster in separate `hms_test_*` databases that are removed afterwards (your app database is not touched) |

In production the session cookie is `Secure`, so the app must be reached over HTTPS. Put it behind a TLS reverse proxy and set `TRUST_PROXY=1`.
