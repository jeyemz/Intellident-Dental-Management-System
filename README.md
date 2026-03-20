# IntelliDent

Dental practice management: React (Vite) frontend, Flask API, MySQL.

## Run with Docker

See **[DOCKER_SETUP.md](DOCKER_SETUP.md)** for `docker-compose` instructions, ports, and troubleshooting.

For verification emails, copy **`.env.example`** to **`.env`** in the project root and set the `SMTP_*` variables (use an app password for Gmail).

## Run locally (no Docker)

See **[SETUP.md](SETUP.md)** for Node, Python, and MySQL / Workbench setup.

## Project layout

| Path | Role |
|------|------|
| `src/` | React UI |
| `backend/` | Flask API (`app.py`) |
| `database/schema.sql` | MySQL schema (used by Docker on first DB init) |

## Common commands

```bash
npm install && npm run dev    # frontend: http://localhost:5173
cd backend && pip install -r requirements.txt && python app.py   # API: port 5000 locally
```

With Docker, the API is exposed at **http://localhost:5001** on the host.
