<div align="center">

# Dual Peak

**A self-hosted productivity dashboard with time tracking, routines, roadmaps, streaks and analytics.**

![Version](https://img.shields.io/badge/version-9.1-blue)
![Python](https://img.shields.io/badge/Python-3.10%2B-3776AB)
![Database](https://img.shields.io/badge/database-SQLite-003B57)
![Docker](https://img.shields.io/badge/deployment-Docker-2496ED)
![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)

[Docker Hub](https://hub.docker.com/r/kaali01/dual-peak) · [Quick start](#quick-start--docker-hub) · [Screenshots](#screenshots) · [MIT License](LICENSE)

</div>

Dual Peak brings daily planning, focused work and long-term goals into a single personal workspace. It is designed for self-hosting, with customizable routines, account-specific storage and visual progress tracking.

## Features

| Feature | Description |
| --- | --- |
| Daily routine | Customize schedules, activities and daily reference targets. |
| Live timer | Start, pause, resume and save focused activity sessions. |
| Activity tracker | Record or correct daily activity totals manually. |
| Analytics | Explore daily, weekly, monthly and yearly progress, productivity scores and growth comparisons. |
| Streak City | Unlock evolving city artwork as qualifying activity days accumulate. |
| Streak freezes | Preserve streaks across missed days using earned freezes. |
| Productivity artwork | Score-based visual emblems, culminating in a dragon at 100. |
| Roadmap | Manage tasks, milestones, month-based or specific-date deadlines, and archived plans. |
| Journal | Keep daily reflections and notes. |
| Reminders | Schedule recurring or one-time in-app alerts with optional advance notice. |
| Import and export | Import routines, roadmaps and supported historical activity JSON; export full workspace backups. |
| Authentication | Account-specific data, password hashing, session authentication and CSRF protection. |

New accounts receive generic sample content. No personal routine or roadmap is required to use the application.

## Screenshots

<!-- Add the following demo-account screenshots to docs/screenshots/ and uncomment this block when ready.

### Dashboard

<p align="center">
  <img src="docs/screenshots/dashboard.png" alt="Dual Peak dashboard" width="900">
</p>

| Live Timer | Analytics |
| --- | --- |
| ![Live Timer](docs/screenshots/Timer.png) | ![Analytics](docs/screenshots/Analytics.png) |

| Daily Routine | Roadmap |
| --- | --- |
| ![Daily Routine](docs/screenshots/Routine.png) | ![Roadmap](docs/screenshots/Roadmap.png) |

| Authentication |
| --- | --- |
| ![Authentication](docs/screenshots/login.png) |

-->

### Streak City — Evolution

Watch the city evolve through its milestone phases, from an empty island at day 0 to a celestial civilization at day 500.

<p align="center">
  <img src="docs/screenshots/streak-city.gif" alt="Animated Streak City evolution from day 0 to day 500" width="616">
</p>

## Technology stack

- **Frontend:** HTML, CSS, vanilla JavaScript and SVG artwork
- **Backend:** Python WSGI application
- **Database:** SQLite
- **Production server:** Gunicorn
- **Reverse proxy and HTTPS:** Caddy
- **Deployment:** Docker and Docker Compose

## Quick start — Docker Hub

Repository: [kaali01/dual-peak](https://hub.docker.com/r/kaali01/dual-peak).

Once the image is published, pull it directly without cloning the source code or building an image locally:

```bash
docker pull kaali01/dual-peak:tagname
```

Replace `tagname` with an actual published tag. Use `latest` only if that tag has been published.

### Run locally with persistent storage

```bash
docker volume create dual_peak_data
docker run -d --name dual-peak --restart unless-stopped \
  -p 127.0.0.1:8000:8000 \
  -v dual_peak_data:/data \
  kaali01/dual-peak:tagname
docker exec -it dual-peak python app.py create-user you@example.com
```

Open <http://localhost:8000/> and sign in. The named volume preserves SQLite data when the container is replaced. Do not delete the volume if you want to retain your records. This loopback-only setup is for local use; use HTTPS for public deployment.

### Deploy the prebuilt image with Docker Compose

Use the supplied `compose.yaml`, `Caddyfile` and `.env.example` from the project. In the `roadmap` service, replace `build: .` with:

```yaml
image: kaali01/dual-peak:tagname
```

Keep the existing environment variables, volumes and Caddy service unchanged. Configure `.env` as described in the production deployment section, then run:

```bash
docker compose pull
docker compose up -d
docker compose exec roadmap python app.py create-user you@example.com
```

Create the account only on initial setup. The published image's availability and supported CPU architectures depend on the tags and builds uploaded to Docker Hub.

## Quick start — local development

Requirements: Python 3.10 or newer. No pip dependencies are required for local testing.

Open a terminal in the project root (the directory containing `app.py`).

```bash
python3 app.py create-user you@example.com
python3 app.py serve
```

Replace the example email with your own and enter a password of 12–256 characters when prompted. Open <http://localhost:8000/> and sign in.

For subsequent starts, run only `python3 app.py serve`. Do not open the frontend HTML directly. The local server is intended for loopback testing, not direct public exposure.

To reset a password:

```bash
python3 app.py reset-password you@example.com
```

This invalidates old login sessions.

## Production deployment — Docker Compose

Requirements: Docker Engine, Docker Compose v2, a server and a domain pointing to that server. Ensure ports 80 and 443 are available for Caddy and restrict administrative access to trusted clients.

```bash
cp .env.example .env
```

Edit `.env` and set your actual domain (without `https://`):

```dotenv
DOMAIN=your-domain.example
```

Build and start the application:

```bash
docker compose up -d --build
docker compose exec roadmap python app.py create-user you@example.com
```

Visit `https://your-domain.example` using your actual domain. Caddy handles HTTPS when DNS and network access are configured correctly. The backend is not published directly to the host.

Useful commands:

```bash
docker compose ps
docker compose logs -f roadmap
docker compose down
```

Do not use `docker compose down -v` unless you intend to delete the persistent volumes. Keep the same Compose project name when upgrading to retain the existing volume.

To deploy the prebuilt Docker Hub image instead of building locally, follow the Docker Hub quick start above.

## Architecture

```mermaid
flowchart TD
    A[Browser] -->|HTTPS| B[Caddy]
    B --> C[Gunicorn / Python WSGI]
    C --> D[(SQLite)]
    D --- E[Persistent Docker volume]
```

The browser renders the dashboard and artwork. The authenticated backend validates and persists account state. SQLite stores the source records used to derive analytics, streaks and freeze balances.

## Data storage and backups

Local database: `data/dual_peak.sqlite3` (override with `DB_PATH`).

Docker database: `/data/dual_peak.sqlite3`, in the `roadmap_data` named volume.

| Table | Purpose |
| --- | --- |
| `users`, `sessions`, `attempts` | Accounts, authentication sessions and rate limiting |
| `routines` | Schedule, activities and daily target |
| `study_sessions` | Timer sessions and active timer state |
| `daily_records` | Manual totals and imported historical metadata |
| `roadmaps` | Active and archived roadmaps |
| `journals`, `reminders` | Journal entries and reminder settings |

Application modules store account-specific JSON payloads in SQLite. Streaks, freeze balances and current productivity scores are derived from saved activity history rather than maintained as separate counters.

Use **Analytics → Export all data** for a workspace JSON backup. This does not include login credentials or sessions. For full server recovery, also maintain consistent SQLite backups using SQLite's backup facility or a copy made while the application is stopped. Store backups privately off the host and test restoration before relying on them.

## Importing your own data

- **Routine:** Edit routine → Import routine. The sample format is available in `config/sample-routine.json`. Import replaces the schedule, activities and target while preserving historical activity records.
- **Roadmap:** Roadmap → Import new roadmap. Use `imports/roadmap-template.json` as a starting point. Importing a new plan archives the previous nonempty plan. Archived plans are read-only until reactivated.
- **Historical activity:** Analytics → Import historical activity. Supports `historical_daily_totals_v1` JSON. Existing recorded dates are skipped to avoid overlap; source monthly statistics remain separate from daily totals.
- **Full workspace:** Analytics → Import backup. A full restore replaces workspace data; export a backup before restoring.

Example roadmap:

```json
{
  "name": "Learning roadmap",
  "tasks": [
    {"title": "Complete a course", "month": "2027-01", "track": "academic"},
    {"title": "Review a project", "date": "2027-02-15", "track": "engineering"}
  ],
  "milestones": [["February 2027", "Project review", "Review progress and next steps"]]
}
```

Supported tracks: `engineering`, `academic`, `language`, `personal`.

## How progress tracking works

- A saved live timer session requires at least 10 minutes of active time.
- A streak day requires at least 60 minutes of recorded activity.
- Every 20 qualifying days earns a freeze, with a maximum balance of five. A missed completed day consumes a freeze if available; a protected day does not increase the streak.
- Productivity score combines 70% capped daily target achievement and 30% activity consistency. Future dates and an unlogged current day are excluded. Changing records or targets may change calculated scores.
- Imported historical productivity scores are retained separately from calculated scores.

Reminders are delivered inside the open application. They are not background push notifications and may be missed if the browser is closed or suspended.

## Project structure

```text
.
├── app.py                  # Backend, authentication and persistence
├── frontend/
│   ├── index.html          # Main dashboard
│   ├── login.html          # Sign-in page
│   ├── css/                # Modular styles
│   └── js/                 # Dashboard, roadmap, timer and analytics logic
├── config/
│   └── sample-routine.json
├── imports/
│   └── roadmap-template.json
├── docs/
│   └── screenshots/       # Public application previews
│       └── streak-city.gif
├── tests/                  # JavaScript tests
├── test_app.py             # Backend integration tests
├── Dockerfile
├── compose.yaml
├── Caddyfile
├── .env.example
├── LICENSE
└── README.md
```

## Testing

Run the backend integration tests and JavaScript test files from the project root. Node.js is required for JavaScript tests.

```bash
python3 test_app.py
for test in tests/*.cjs; do node "$test" || exit 1; done
```

Test the actual browser experience, Docker build, HTTPS and database restoration on the destination host before exposing a deployment publicly.

## Upgrading

Export your workspace and back up SQLite before upgrading. Stop the previous application, preserve its database and update the backend and frontend together. For V8/V9 databases, no schema migration is required by V9.1. Older accounts relying on unsaved personal defaults should export their routine before upgrading or import it afterward. Do not point the new application at a legacy V7 database; use the supported JSON backup import instead.

## Security and privacy

- Keep `.env`, private JSON exports, database files, credentials and backups out of public repositories and Docker build contexts.
- Use HTTPS and strong, unique passwords. Keep the host and dependencies updated.
- Restrict direct access to the backend and database.
- Review Git history and image contents before publishing. Ignore rules do not remove previously committed files.
- Self-hosting does not eliminate the need for regular backups and security maintenance.

## Contributing and license

Bug reports and feature suggestions are welcome through the repository's issue tracker once published. Include reproduction steps and avoid sharing private account data.

Dual Peak is licensed under the **MIT License**. You may use, copy, modify, distribute, and sell the software, provided the original copyright and license notice are retained as required by the license. The software is provided without warranty. See the [LICENSE](LICENSE) file for the full terms.

