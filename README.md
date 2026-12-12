# 🟢 DeployPulse — Deployment & Incident Observability Tracker

DeployPulse is a full-stack **MERN** application for small engineering teams. It records every deployment of every service, tracks production incidents from detection to resolution, and turns that history into the delivery metrics DevOps teams care about: **deployment success rate, change failure rate and MTTR (mean time to resolve)**.

## Problem it solves

In small teams, deployment history lives in CI logs, incident notes live in chat threads, and nobody can quickly answer:

- *What did we ship to production, when, and did it work?*
- *Which deploy caused this outage?*
- *How long do incidents take to fix, and is it getting better?*

DeployPulse puts deployments and incidents in one place, links incidents to the deployment that caused them, and calculates the metrics automatically.

---

## ✨ Features

**Services**
- Register each deployable service (name, team, repository, description).
- Health status per service: **healthy**, **at risk** (last production deploy failed or was rolled back) or **degraded** (has an open incident).
- Deleting a service that has history needs explicit confirmation (the API returns `409` unless `?force=true`).

**Deployments**
- Log a deploy with version, environment (development, staging, production), status, commit SHA, who deployed and notes.
- Change status inline (in progress → success, failed or rolled back). `finishedAt` and duration are set automatically.
- Filter by service, environment and status, with pagination.

**Incidents**
- Report an incident with severity **SEV1–SEV4**, optionally linked to the deployment suspected of causing it. The API checks that the deployment belongs to the same service.
- Status flow: open → investigating → monitoring → resolved. `resolvedAt` is set automatically and cleared if the incident is reopened.
- **Timeline:** post updates; every status change is logged automatically.
- Filter by service, severity, status or "active only".

**Overview dashboard (last 30 days)**
- Total deployments, success rate, **change failure rate**, **MTTR**, open incidents by severity.
- 14-day deployments-per-day chart (built with plain CSS, no chart library).
- Active incidents and a service health table.

**Across the app**
- JWT authentication with bcrypt-hashed passwords; every record is private to its owner.
- Validation on both client and server (`express-validator` and Mongoose schema rules).
- One central error handler that always returns JSON in the same shape.
- Responsive layout for mobile and desktop.

## 🛠 Technologies used

| Layer | Tech |
|---|---|
| Frontend | React 18, React Router, Axios, Vite, plain CSS |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose (aggregation pipelines for metrics) |
| Auth | JSON Web Tokens, bcryptjs |
| Validation | express-validator, Mongoose validators |
| Testing | Jest, Supertest, mongodb-memory-server |
| AI tool | Code0 VS Code extension |

## 🏗 Application architecture

```
┌──────────────┐  JSON over HTTP (Axios + JWT)  ┌──────────────────────────────────────┐  Mongoose  ┌─────────┐
│ React client │ ─────────────────────────────▶ │ Express API                          │ ─────────▶ │ MongoDB │
│ Vite :5173   │ ◀───────────────────────────── │ route → validate → protect (JWT) →   │ ◀───────── │         │
└──────────────┘                                │ controller → service → errorHandler  │            └─────────┘
                                                └──────────────────────────────────────┘
```

**Server request flow:** route → validation rules → `validate` middleware → `protect` (JWT) → controller → model. Metric calculations live in `services/metricsService.js` so controllers stay thin. Any error goes to `errorHandler`, which returns `{ success: false, message, errors? }`.

### Data model

```
User 1───* Service 1───* Deployment
                  1───* Incident *───0..1 Deployment   (suspected cause)
                                  └── updates[] (timeline entries)
```

- **Service:** `name` (unique per user), `team`, `description`, `repoUrl`
- **Deployment:** `service`, `version`, `environment`, `status`, `commitSha`, `deployedBy`, `notes`, `startedAt`, `finishedAt`, virtual `durationMinutes`
- **Incident:** `service`, `deployment?`, `title`, `description`, `severity`, `status`, `detectedAt`, `resolvedAt`, `updates[]`, virtual `minutesToResolve`

Every document stores its `user`, and every query filters by it.

### How the metrics are calculated

| Metric | Formula |
|---|---|
| Deployment success rate | successful deploys ÷ finished deploys (success + failed + rolled back) |
| Change failure rate | production deploys that failed, were rolled back, **or are linked to an incident** ÷ all production deploys |
| MTTR | average of `resolvedAt − detectedAt` for incidents resolved in the window |

### Folder structure

```
deploypulse/
├── server/
│   ├── src/
│   │   ├── app.js, server.js
│   │   ├── config/db.js
│   │   ├── models/          # User, Service, Deployment, Incident, constants
│   │   ├── controllers/     # auth, service, deployment, incident, metrics
│   │   ├── services/        # metricsService (aggregations)
│   │   ├── routes/          # routes + validation rules
│   │   ├── middleware/      # auth (JWT), validate, errorHandler
│   │   └── utils/           # AppError, asyncHandler, ownership helpers
│   └── tests/               # Jest + Supertest
├── client/src/
│   ├── api/client.js        # Axios instance + API functions
│   ├── context/AuthContext.jsx
│   ├── hooks.js             # useLoad, useServices
│   ├── pages/               # Overview, Services, Deployments, Incidents, AuthPage
│   └── components/          # Navbar, Badge, Field, Pager, ProtectedRoute
└── docs/screenshots/
```

### API endpoints

All routes except register, login and health need `Authorization: Bearer <token>`.

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register`, `/api/auth/login` | Returns `{ token, user }` |
| GET | `/api/auth/me` | Current user |
| GET / POST | `/api/services` | List (with health, last prod deploy, open incidents) / create |
| PUT / DELETE | `/api/services/:id` | Update / delete (`?force=true` to delete history too) |
| GET / POST | `/api/deployments` | List (`service`, `environment`, `status`, `page`, `limit`) / create |
| PUT / DELETE | `/api/deployments/:id` | Update (e.g. status) / delete |
| GET / POST | `/api/incidents` | List (`service`, `severity`, `status`, `active`, `page`) / create |
| GET / PUT / DELETE | `/api/incidents/:id` | Detail / update / delete |
| POST | `/api/incidents/:id/updates` | Add a timeline update (optionally change status) |
| GET | `/api/metrics?days=30` | Dashboard metrics |
| GET | `/api/health` | Health check |

---

## ⚙️ Setup and installation

**Prerequisites:** Node.js 18+ and MongoDB (local, or a free MongoDB Atlas cluster).

```bash
git clone https://github.com/<your-username>/deploypulse.git
cd deploypulse
npm run install:all
cd server
cp .env.example .env        # Windows: copy .env.example .env
```

Edit `server/.env`:

```
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/deploypulse     # or your Atlas connection string
JWT_SECRET=some-long-random-string
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
NODE_ENV=development
```

## ▶️ Running the application

From the project root, in two terminals:

```bash
npm run server     # API on http://localhost:5000
npm run client     # React app on http://localhost:5173
```

Open http://localhost:5173, sign up, add a service, log a few deployments, report an incident and watch the overview update.

### Running tests

```bash
npm test
```

Tests use an in-memory MongoDB (the first run downloads it). They cover:

- **Auth:** register, login, duplicate email, validation, missing or invalid tokens, malformed JSON.
- **Services:** CRUD, name and URL validation, unique name per user, delete protection with `force`, ownership.
- **Deployments:** status flow and automatic `finishedAt`, validation (environment, status, SHA format, `finishedAt` before `startedAt`), deploying to another user's service, filters and pagination.
- **Incidents:** linking a deployment (and rejecting one from another service), timeline updates, automatic `resolvedAt` on resolve and reopen, active filter, privacy between users.
- **Metrics:** success rate, change failure rate (including "successful" deploys that caused an incident), MTTR, open incidents by severity, 14-day series.

## 📸 Screenshots

> Add your screenshots to `docs/screenshots/` and they will show here.

| Overview | Deployments | Incident timeline |
|---|---|---|
| ![Overview](docs/screenshots/overview.png) | ![Deployments](docs/screenshots/deployments.png) | ![Incident](docs/screenshots/incident.png) |

Demo video: N/A (see screenshots above)

---

## 🤖 AI development experience (Code0)

>I used Code0 as an AI coding assistant while setting up, running, and verifying the DeployPulse full-stack MERN application. Overall, Code0 helped accelerate environment configuration, troubleshooting test execution issues, and verifying API and UI workflows. I accepted clear configuration and command guidance after inspecting the existing files, and I manually verified every step by running the Express backend, React frontend, and full Jest test suite locally.

### Tasks where I used Code0

1. **Configuring environment variables and MongoDB Atlas connection**
   - How Code0 helped: Guided the setup of `server/.env` from `.env.example`, including configuring `PORT`, `MONGO_URI` for MongoDB Atlas, `JWT_SECRET`, and `CLIENT_URI`.
   - What I verified: Confirmed the Express server connected cleanly to MongoDB Atlas on port `5000` and served `/api/health` without exposing `.env` in Git.
   - Outcome: Both the backend API and React client started and communicated properly on localhost.

2. **Debugging Jest test database startup (`MongoMemoryServer` `spawn UNKNOWN` error)**
   - How Code0 helped: Identified why `server/tests/setup.js` failed on Windows when `MongoMemoryServer` could not spawn `mongod` (`spawn UNKNOWN` / 10000ms timeout) and showed how to point `MONGO_URI_TEST` to a dedicated Atlas test database (`deploypulse_test`).
   - What I verified: Inspected `server/tests/setup.js` to confirm `process.env.MONGO_URI_TEST` bypasses `MongoMemoryServer` and ran `npm test` in PowerShell.
   - Outcome: All 4 test suites (25/25 tests across auth, services, deployments, and incidents) passed cleanly.

3. **Validating end-to-end user flows and repository documentation**
   - How Code0 helped: Provided a structured verification checklist for testing registration/login, service creation, deployment logging, incident timeline updates, and organizing the repository structure.
   - What I verified: Manually tested every page in the browser (`http://localhost:5173`), saved the Overview, Deployments, and Incident timeline screenshots in `docs/screenshots/`, and verified `.gitignore` before pushing to GitHub.
   - Outcome: Clean, tested, and documented codebase pushed to the public `deploypulse` GitHub repository.

---

## ⚠️ Known limitations

- Data is per user. There are no shared team workspaces or roles yet.
- Deployments are logged manually or through the API. There is no CI/CD webhook integration (e.g. GitHub Actions) yet.
- Metrics use a fixed 30-day window on the dashboard (the API accepts `?days=`). The chart groups days in UTC.
- The JWT is stored in `localStorage`; production would use httpOnly cookies and refresh tokens.
- No real-time updates (WebSockets) or alert notifications (Slack/email).
- The frontend has no automated tests; the UI was tested manually end to end.

## 🚀 Possible improvements

A GitHub Actions webhook to record deploys automatically, team workspaces with roles, Slack alerts for SEV1/SEV2 incidents, postmortem templates, DORA metrics (deployment frequency, lead time), and deployment to Render + Vercel + MongoDB Atlas.
