# OpsRelay

[![CI](https://github.com/KrishTaliyan/OPSRELAY/actions/workflows/ci.yml/badge.svg)](https://github.com/KrishTaliyan/OPSRELAY/actions/workflows/ci.yml)

**Every incident has an owner. Every handoff has context.**

**Live demo:** <https://client-mauve-beta-96.vercel.app>. The sign-in page lists two demo accounts. The first visit after a quiet spell can take about a minute, because the free server goes to sleep.

OpsRelay is an incident continuity platform for cloud operations teams. It tracks incidents from report to postmortem, and makes the riskiest moment of on-call work explicit: the change of shift.

![OpsRelay public page](screenshots/welcome.png)

![Engineer home page with the next deadline](screenshots/dashboard.png)

**The problem.** Incidents outlive shifts. When one engineer leaves and another arrives, the investigation so far, the blockers and the next step usually travel through chat messages or memory. Work gets repeated, and nobody can say for certain who was responsible.

**Who it is for.** On-call and platform engineers, the operations leads who manage them, and stakeholders who need a read-only view.

**What makes it different: Smart Shift Handoff.** The outgoing engineer selects unresolved incidents and adds context, blockers and next actions. Publishing freezes a server-built snapshot of each incident. The incoming engineer reviews it, formally acknowledges responsibility and takes over the incidents. The snapshot never changes afterwards, even when the live incidents do.

**And it checks itself.** While the handoff is being written, a continuity check asks what the next engineer would ask: what was found, what to do next, who owns it, and what was left out. The answer is a plain “9 of 11 answered” with the open questions listed, and both engineers see it.

## Contents

[Features](#features) · [Screenshots](#screenshots) · [Technology](#technology) · [Quick start](#quick-start) · [Architecture](#architecture) · [Database](#database-design) · [Permissions](#authentication-and-permissions) · [Workflows](#main-workflows) · [API](#api-reference) · [Testing](#testing) · [Security](#security) · [Deployment](#deployment) · [Code0](#code0-experience) · [Limitations](#limitations)

## Features

- **Incidents:** report, assign, claim, edit, comment and resolve. Search, six filters, sorting and pagination run on the server, and filters stay in the URL.
- **Lifecycle:** Open → Acknowledged → Investigating → Monitoring → Resolved, one step at a time.
- **SLA tracking:** the target and deadline are fixed at creation, with a live countdown and four states: on track, at risk, breached and met.
- **Audit trail:** every incident change is recorded automatically with its author and time.
- **Smart Shift Handoff:** private drafts, frozen snapshots, acknowledgement, owned action items, completion and searchable history. Each snapshot shows what has changed on the live incident since.
- **Continuity check:** lists the questions a handoff leaves open, and suggests the outgoing engineer's own open incidents so none is forgotten.
- **Takeover:** accepting a handoff can assign its open incidents to the incoming engineer in the same step. Incidents that someone else has claimed are left alone.
- **Seen before:** an incident page lists resolved ones with something in common, why they match, and what fixed them.
- **Insights:** median response times, SLA results and handoff quality compared with the period before, incidents by service and by hour of the week, and incidents that keep passing from shift to shift.
- **Search:** press Ctrl+K (⌘K on a Mac) to find an incident, handoff, runbook, service or person from anywhere.
- **Copy as text:** turns a handoff into a short message for a chat channel.
- **Download as CSV:** saves every incident that matches the current filters, up to 5,000, as a file that is safe to open in a spreadsheet.
- **A home page per role:** viewers see service status in plain words, engineers see their own shift first, and administrators see the whole team.
- **Light and dark themes:** follows the system setting until someone picks one.
- **Front page and sign-up:** visitors can read what OpsRelay does and create an account, which is always a viewer.
- **Dashboard:** key counts, active incidents by urgency, handoffs waiting for you, your action items, service health, engineer workload, recent activity and charts over 7 or 30 days.
- **Services:** ownership, linked incidents and runbooks, and health derived from active incidents.
- **Runbooks:** structured symptoms, causes, investigation, mitigation and verification steps.
- **Postmortems:** one per resolved incident, with follow-up actions. Every section is required before completion.
- **Team:** three roles, enforced by the API. Administrators add, change and deactivate members, and reset their passwords.
- **Accounts:** people change their own password, which signs out their other devices.
- **Interface:** responsive from phone to desktop, with loading, empty and error states throughout.

## Screenshots

All images were captured from the running application with its seeded demo data.

| Incident list | Incident details |
| --- | --- |
| ![Incident list with filters and SLA states](screenshots/incident-list.png) | ![Incident details with SLA and audit trail](screenshots/incident-details.png) |

| Handoff creation | Incoming handoff acknowledgement |
| --- | --- |
| ![Handoff creation form](screenshots/handoff-creation.png) | ![Incoming engineer reviewing a handoff](screenshots/handoff-acknowledgement.png) |

| Insights | Search from anywhere |
| --- | --- |
| ![Insights with response times, services and busiest hours](screenshots/insights.png) | ![Search results for incidents and runbooks](screenshots/search.png) |

| Handoff history |
| --- |
| ![Handoff history](screenshots/handoff-history.png) |

## Technology

| Area | Tools |
| --- | --- |
| Frontend | React 19, Vite 8, Tailwind CSS 4, React Router 7, TanStack Query 5, Axios, React Hook Form, Zod, Recharts, Lucide icons |
| Backend | Node.js 22, Express 5, Mongoose 9, Zod 4, JSON Web Tokens, bcryptjs, Helmet, express-rate-limit, Morgan |
| Database | MongoDB (local or Atlas) |
| Testing | Vitest, Supertest, mongodb-memory-server, React Testing Library, jsdom |
| Tooling | npm workspaces, ESLint, concurrently, GitHub Actions |

The whole project is JavaScript with ES modules.

## Quick start

### Prerequisites

- Node.js 22.13 or later, with npm 10 or later
- Git
- MongoDB: a local server on port 27017, or a [MongoDB Atlas](https://www.mongodb.com/atlas) connection string

### Install and run

```bash
git clone https://github.com/KrishTaliyan/OPSRELAY.git
cd OPSRELAY
npm install
cp .env.example .env     # PowerShell: Copy-Item .env.example .env
npm run seed
npm run dev
```

Open <http://localhost:5180>. The API runs on port 4100 and Vite forwards `/api` to it.

The defaults in `.env.example` work with a local MongoDB. To use Atlas, set `MONGODB_URI` to your connection string (including a database name such as `/opsrelay`) and allow your IP address in Atlas. Collections and indexes are created automatically.

### Demo accounts

| Role | Name | Email |
| --- | --- | --- |
| Administrator | Avery Morgan | `admin@opsrelay.local` |
| Engineer | Maya Chen | `engineer1@opsrelay.local` |
| Engineer | Daniel Okafor | `engineer2@opsrelay.local` |
| Viewer | Priya Nair | `viewer@opsrelay.local` |

The sign-in page shows the details of Maya and Priya, who use `DEMO_PASSWORD` (`demo-opsrelay`). Their password cannot be changed in the app. Avery and Daniel use `SEED_PASSWORD`, which is `OpsRelay-Demo-2026` unless you change it before seeding. Keep that one private on a public site.

`npm run seed` is safe to repeat: it adds only what is missing. Demo incidents are dated relative to the moment you seed, so their SLA countdowns run out after a while. **`npm run seed:reset` deletes all OpsRelay data in the configured database** and creates a fresh set. It refuses to run when `NODE_ENV=production`.

### Try the handoff in three minutes

1. Sign in as Maya, open **Shift Handoffs → Prepare handoff** and choose Daniel as the incoming engineer.
2. Write a summary, add the incidents it suggests, and watch the continuity check at the bottom as you fill in next actions. Add an action item, then publish.
3. Sign in as Daniel. The handoff is waiting on the overview. Review each incident and acknowledge. Maya's incidents are now Daniel's.
4. Change the status of one of those incidents, then reopen the handoff. The snapshot is unchanged, and a note shows what is different now.
5. Finish the action item and complete the handoff.

### Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Run the API and the Vite dev server together |
| `npm run dev:server`, `npm run dev:client` | Run one of them |
| `npm run build` | Build the client into `client/dist` |
| `npm start` | Start the API, which also serves the built client |
| `npm run seed`, `npm run seed:reset` | Add demo data, or delete everything and start again |
| `npm test` | Run all tests |
| `npm run test:server`, `npm run test:client` | Run one test suite |
| `npm run lint` | Run ESLint |

### Environment variables

The server validates these at startup and lists every problem if any are invalid.

| Variable | Default | Purpose |
| --- | --- | --- |
| `NODE_ENV` | `development` | Use `production` when deployed. It turns on secure cookies and rejects placeholder secrets. |
| `PORT` | `4100` | API port |
| `CLIENT_PORT` | `5180` | Vite dev server port, development only |
| `MONGODB_URI` | required | MongoDB connection string |
| `JWT_SECRET` | required | Signs sessions. At least 32 characters. |
| `SESSION_HOURS` | `8` | How long a sign-in lasts |
| `ALLOWED_ORIGINS` | empty | Extra browser origins allowed to call the API, comma separated |
| `ALLOW_SIGNUP` | `false` | `true` lets visitors create their own viewer account |
| `DEMO_PASSWORD` | empty | Password of the demo viewer and engineer, shown on the sign-in page. Leave it empty when the data is real. |
| `TRUST_PROXY_HOPS` | `0` | Reverse proxies in front of the app. Use `1` on Render. |
| `LOGIN_RATE_LIMIT_MAX` | `10` | Failed sign-ins allowed per IP address every 15 minutes |
| `SLA_CRITICAL_MINUTES` | `30` | SLA target for critical incidents |
| `SLA_HIGH_MINUTES` | `120` | SLA target for high incidents |
| `SLA_MEDIUM_MINUTES` | `480` | SLA target for medium incidents |
| `SLA_LOW_MINUTES` | `1440` | SLA target for low incidents |
| `SEED_PASSWORD` | required to seed | Password for the demo accounts that are not shown on the sign-in page |

Generate a secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

## Architecture

```mermaid
flowchart LR
  Browser["React app<br/>Router, TanStack Query, forms"]
  subgraph Express["Express API at /api/v1"]
    Middleware["Middleware<br/>origin check, session, role, Zod validation"]
    Controllers["Routes and controllers"]
    Services["Services and policies<br/>business rules, snapshots, SLA"]
    Middleware --> Controllers --> Services
  end
  Browser -- "JSON + HttpOnly cookie" --> Middleware
  Services -- Mongoose --> MongoDB[("MongoDB")]
```

```text
opsrelay/
├── client/
│   ├── src/
│   │   ├── app/          Providers and routes
│   │   ├── components/   Shared interface pieces
│   │   ├── features/     auth, dashboard, incidents, handoffs, insights, search, services,
│   │   │                 runbooks, postmortems, team
│   │   ├── hooks/        Shared hooks
│   │   ├── lib/          API client, query client, server clock, labels
│   │   ├── styles/       Tailwind theme
│   │   └── utils/        Formatting and form helpers
│   └── tests/
├── server/
│   ├── src/
│   │   ├── config/       Environment, constants, database
│   │   ├── routes/       URLs, role checks and validation
│   │   ├── controllers/  HTTP in and out
│   │   ├── services/     Business rules and permissions
│   │   ├── models/       Mongoose schemas and indexes
│   │   ├── middleware/   Session, roles, validation, security, errors
│   │   ├── validators/   Zod schemas
│   │   ├── seed/         Demo data
│   │   └── utils/        SLA, health, sessions, errors
│   └── tests/
├── screenshots/
├── .env.example
└── render.yaml
```

### Key decisions

- **One origin.** Express serves the built client, so the session cookie can be `SameSite=Strict` and CORS stays off by default.
- **The server decides permissions.** Detail responses include a `permissions` object, calculated by the same policy modules that enforce the rules. The interface uses it to show or hide actions.
- **Handoff changes are atomic.** Each transition updates one document, only if it is still in the expected state, and writes its history entry in the same operation. If two people acknowledge at once, exactly one succeeds.
- **Incident writes are grouped.** A change and its audit entry, or a handoff and the incidents it takes over, share a MongoDB transaction on a replica set or Atlas. A standalone MongoDB has no transactions, so the server undoes earlier writes if a later one fails.
- **Matches and checks explain themselves.** Similar incidents come with the service, tags or title words they share, and the continuity check counts plain questions.
- **SLA state is calculated, not stored.** It depends on the clock, so it is worked out on read and can never be stale.
- **Incident numbers use an atomic counter,** so simultaneous reports never share a number.

## Database design

| Collection | Holds | Main relationships |
| --- | --- | --- |
| `users` | Name, unique email, password hash, role, active flag | |
| `services` | Name, unique slug, description, active flag | Owner → user |
| `incidents` | Number, details, severity, status, SLA target and deadline, timestamps | Service, reporter and assignee |
| `incidentactivities` | Append-only audit entries | Incident, actor |
| `incidentcomments` | Comments and investigation notes | Incident, author |
| `handoffs` | Shift, briefing, status, embedded snapshots, continuity result, action items and events | Outgoing, incoming and acting users; incidents |
| `runbooks` | Structured procedures | Service, creator |
| `postmortems` | Analysis and follow-up actions, unique per incident | Incident, author |
| `counters` | Last incident number for each year | |

```mermaid
erDiagram
  USER ||--o{ SERVICE : owns
  SERVICE ||--o{ INCIDENT : affects
  USER ||--o{ INCIDENT : "reports or is assigned"
  INCIDENT ||--o{ ACTIVITY : records
  INCIDENT ||--o{ COMMENT : has
  INCIDENT ||--o| POSTMORTEM : has
  SERVICE ||--o{ RUNBOOK : has
  USER ||--o{ HANDOFF : "hands over or receives"
  HANDOFF }o--o{ INCIDENT : "snapshots"
```

**Historical snapshots.** A handoff stores a copy of each incident: number, title, severity, status, environment, service name, assignee name, last update, SLA deadline and latest investigation note. The server builds the copy from the database and captures it again at the moment of publishing. The browser sends only incident IDs and the engineer's own notes. Names are stored as text, so renaming a service later does not rewrite history.

## Authentication and permissions

Signing in sets a signed JWT in an HttpOnly cookie that scripts cannot read. The account is loaded again on every request, so a role change or deactivation applies immediately. Each session also carries a version number that must match the account. Changing or resetting a password, or deactivating the account, raises it and ends every earlier session. There is no public registration: administrators create accounts.

| Action | Administrator | Engineer | Viewer |
| --- | :---: | :---: | :---: |
| View incidents, published handoffs, services, runbooks, postmortems and dashboard | Yes | Yes | Yes |
| Download the incident list | Yes | Yes | Yes |
| View team members | Yes | Yes | Without emails |
| Report incidents, comment, edit details and severity, advance status | Yes | Yes | No |
| Claim an incident | Yes | Yes | No |
| Reassign an incident to someone else | Yes | If assignee, reporter, or it is unassigned | No |
| Change an incident's service or environment | Yes | No | No |
| Correct a status outside the normal lifecycle | Yes, with a reason | No | No |
| Prepare a handoff | For anyone | For own shift | No |
| View, edit, publish or delete a draft handoff | Yes | If author or outgoing engineer | No |
| Acknowledge a handoff | Yes, unless outgoing engineer | If incoming engineer | No |
| Update a handoff action item | Yes | If its owner or incoming engineer | No |
| Complete a handoff | Yes; a reason is needed if work is open | If incoming engineer and all items are done | No |
| Write and edit postmortems | Yes | Yes | No |
| Change own password | Yes | Yes | Yes |
| Manage services, runbooks and team members, and reset passwords | Yes | No | No |

## Main workflows

### Incident lifecycle

```mermaid
stateDiagram-v2
  direction LR
  [*] --> Open
  Open --> Acknowledged
  Acknowledged --> Investigating
  Investigating --> Monitoring
  Monitoring --> Resolved
  Resolved --> [*]
```

- Steps cannot be skipped, repeated or reversed. An administrator can make a correction with a reason of at least 10 characters, which is added to the audit trail.
- Resolved incidents are read-only, except for comments and the postmortem.
- Reopening an incident returns a completed postmortem to draft.

**SLA states.** An active incident is *on track* while more than 20% of its target time remains, *at risk* at 20% or less, and *breached* once the deadline is reached. A resolved incident is *met* if it was resolved by the deadline, otherwise *breached*. Changing the severity never moves the deadline.

**Service health.** A critical active incident means *outage*. High or medium means *degraded*. Otherwise the service is *operational*.

### Shift handoff

```mermaid
sequenceDiagram
  actor A as Outgoing engineer
  participant S as OpsRelay
  actor B as Incoming engineer
  A->>S: Save draft (incidents, context, actions)
  S-->>A: Open questions
  A->>S: Publish
  S->>S: Freeze snapshots and continuity result
  S-->>B: Shown as waiting for you
  B->>S: Review and acknowledge
  S->>S: Assign open incidents to B, unless declined
  B->>S: Update action items
  B->>S: Complete
```

1. **Draft.** Private to its author, the outgoing engineer and administrators. It can be edited or deleted.
2. **Published.** Needs a summary and at least one incident, all unresolved. The content is now final.
3. **Acknowledged.** The review page asks the incoming engineer to tick off each incident before accepting, with an optional note. The outgoing engineer can never acknowledge their own handoff, not even as an administrator. Open incidents that belong to the outgoing engineer, or to nobody, move to the incoming engineer unless that box is unticked, and each move is added to the incident's audit trail.
4. **Completed.** Possible once every action item is done. An administrator can close a handoff with open work by giving a reason.

Action items move between Pending, In progress and Completed while the handoff is acknowledged. Every change is recorded in the handoff's history.

**Continuity check.** It asks whether there is a summary and at least one incident. For each incident it asks what has been found, what to do next and who is assigned. Every unresolved incident of the outgoing engineer that is missing from the handoff counts as one more open question. Gaps never block publishing. The form sends only which fields are filled in, not their text.

## API reference

The base path is `/api/v1`. Every route except health, login, sign-up, sign-in options and logout requires a session. "Operator" means engineer or administrator.

| Method and path | Access | Purpose and parameters |
| --- | --- | --- |
| `GET /health` | Public | Application and database status. `503` when the database is unreachable. |
| `POST /auth/login` | Public | `email`, `password` |
| `GET /auth/options` | Public | Whether sign-up is open, and the demo accounts if `DEMO_PASSWORD` is set |
| `POST /auth/signup` | Public | `name`, `email`, `password`. Creates a viewer, if `ALLOW_SIGNUP` is `true`. |
| `POST /auth/logout` | Public | Clears the cookie |
| `GET /auth/me` | Any role | Current user |
| `POST /auth/password` | Any role | `currentPassword`, `newPassword`. Ends the user's other sessions. |
| `GET /dashboard/overview` | Any role | `days` (7 or 30), `timezone` |
| `GET /dashboard/activity` | Any role | `limit` (up to 50) |
| `GET /insights` | Any role | `days` (30 or 90), `timezone` |
| `GET /search` | Any role | `q`. Up to five each of incidents, handoffs, runbooks, services and people. |
| `GET /incidents` | Any role | `search`, `severity`, `status` (or `ACTIVE`), `serviceId`, `environment`, `assigneeId` (or `unassigned`), `sla`, `sortBy`, `sortOrder`, `page`, `limit` |
| `POST /incidents` | Operator | `title`, `description`, `serviceId`, `environment`, `severity`; optional `assigneeId`, `impactDescription`, `tags` |
| `GET /incidents/export` | Any role | A CSV file of every match, up to 5,000. The parameters of `GET /incidents`, except `page` and `limit`. |
| `GET /incidents/:id` | Any role | Details, SLA, permissions and related records |
| `GET /incidents/:id/similar` | Any role | Up to three resolved incidents, why they match and what fixed them |
| `PATCH /incidents/:id` | Operator | Any of the creation fields |
| `PATCH /incidents/:id/status` | Operator | `status`, optional `note`. Administrators: `correction`, `reason` |
| `GET /incidents/:id/comments` | Any role | `page`, `limit` |
| `POST /incidents/:id/comments` | Operator | `content`, `type` (`COMMENT` or `INVESTIGATION`) |
| `GET /incidents/:id/activities` | Any role | `page`, `limit` |
| `GET /incidents/:id/postmortem` | Any role | The incident's postmortem |
| `POST /incidents/:id/postmortem` | Operator | `summary`; optional `impact`, `rootCause`, `resolution`, `lessonsLearned`, `actionItems`, `status` |
| `PATCH /postmortems/:id` | Operator | Any of the fields above |
| `GET /handoffs` | Any role | `search`, `status`, `engineerId`, `box` (`incoming` or `outgoing`), `from`, `to`, `page`, `limit` |
| `POST /handoffs` | Operator | `title`, `shiftStartAt`, `shiftEndAt`, `incomingEngineerId`; optional `outgoingEngineerId`, `summary`, `operationalFocus`, `blockers`, `notes`, `incidents`, `actionItems` |
| `GET /handoffs/suggested-incidents` | Operator | `outgoingEngineerId`. That engineer's unresolved incidents. |
| `POST /handoffs/check` | Operator | `outgoingEngineerId`, `hasSummary`, `incidents`. Runs the continuity check without saving. |
| `GET /handoffs/:id` | Any role | Snapshots with current values beside them, continuity result, actions, history and permissions |
| `PATCH /handoffs/:id` | Author, outgoing engineer, admin | Draft only. Any of the fields above. |
| `DELETE /handoffs/:id` | Author, outgoing engineer, admin | Draft only |
| `POST /handoffs/:id/publish` | Author, outgoing engineer, admin | Freezes the snapshots |
| `POST /handoffs/:id/acknowledge` | Incoming engineer, admin | Optional `note`, and `takeOver` to assign the open incidents to the incoming engineer |
| `PATCH /handoffs/:id/action-items/:actionItemId` | Item owner, incoming engineer, admin | `status` |
| `POST /handoffs/:id/complete` | Incoming engineer, admin | `reason`, required for an administrator closing open work |
| `GET /services` | Any role | `search`, `isActive` |
| `GET /services/:id` | Any role | Details, health, incidents and runbooks |
| `POST /services` | Admin | `name`, `slug`, `description`, `ownerId` |
| `PATCH /services/:id` | Admin | Any of the fields above, or `isActive` |
| `DELETE /services/:id` | Admin | Retires the service. Blocked while it has active incidents. |
| `GET /runbooks` | Any role | `search`, `serviceId`, `page`, `limit` |
| `GET /runbooks/:id` | Any role | Details |
| `POST /runbooks` | Admin | `title`, `serviceId`, `description`, `symptoms`, `possibleCauses`, `investigationSteps`, `mitigationSteps`, `verificationSteps` |
| `PATCH /runbooks/:id` | Admin | Any of the fields above |
| `GET /users` | Any role | `search`, `role`, `isActive` |
| `GET /users/:id` | Any role | Team member |
| `POST /users` | Admin | `name`, `email`, `password`, `role` |
| `PATCH /users/:id` | Admin | `name`, `role`, `isActive` |
| `POST /users/:id/password` | Admin | `password`. Not for your own account. Ends the member's sessions. |

```json
{ "success": true, "data": { "items": [], "pagination": { "page": 1, "limit": 20, "total": 0, "totalPages": 1 } } }
```

```json
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "Please check your input.", "details": [{ "path": "title", "message": "Title is required." }] } }
```

Common status codes: `400` invalid input, `401` not signed in, `403` not allowed, `404` not found or not visible to you, `409` conflicts with the current state, `429` too many failed password attempts, `503` database unavailable.

## Testing

```bash
npm test
```

| Suite | Result | Covers |
| --- | --- | --- |
| Server | 159 tests in 11 files passed | Authentication, sign-up, demo accounts, passwords, roles, incident lifecycle, CSV download, SLA boundaries, the full handoff workflow, the continuity check, takeover, simultaneous requests, rollback, similar incidents, search, insights, postmortems, dashboard and seeding |
| Client | 51 tests in 7 files passed | Front page, sign-in, sign-up, demo accounts, theme, home pages, password changes, protected routes, incident and handoff forms, CSV download, status display, acknowledgement, search, insights, and loading, empty and error states |

These results are from Windows 11 with Node.js 22.17. GitHub Actions also runs the linter, the build and both suites on every push to `main` and every pull request. The server tests send real HTTP requests to the Express app, backed by an in-memory MongoDB replica set. They never read `.env` or touch your database. The client tests use a simulated API.

The first server run downloads a MongoDB binary of several hundred megabytes. To use an installed one instead, set `MONGOMS_SYSTEM_BINARY` to the path of `mongod` and `MONGOMS_SYSTEM_BINARY_VERSION_CHECK=false`.

The main workflows were also checked in Microsoft Edge against the running application: a complete two-person handoff, incident creation to postmortem, administration, viewer restrictions, and page layouts at phone, tablet and desktop widths. Those browser scripts are not part of this repository.

## Security

- Passwords are hashed with bcrypt (cost 12) and excluded from queries by default.
- Session tokens live only in HttpOnly, `SameSite=Strict` cookies, marked `Secure` in production.
- Roles and ownership are checked on the server for every write. Roles sent by the client are never trusted.
- Zod validates every request body and list filter. Unknown body fields are rejected, and search text is escaped, so query objects cannot reach MongoDB.
- Values in a downloaded CSV that a spreadsheet could run as a formula get a leading apostrophe, so they stay text.
- Writes from other origins are refused. Failed sign-ins and password changes are rate limited, and the sign-in error is the same for unknown emails and wrong passwords.
- Changing a password needs the current one, and ends every other session.
- Helmet sets security headers, including a content security policy. Request bodies are limited to 200 KB.
- Unexpected errors are logged on the server and never returned with internal details.
- Production refuses to start with the placeholder `JWT_SECRET`, or to seed with the default password.

These measures reduce common risks. The application has not had an independent security review.

## Deployment

OpsRelay runs on [Render](https://render.com) with MongoDB Atlas at <https://opsrelay-fb78.onrender.com>, which serves both the API and the app. [Vercel](https://vercel.com) serves the app as well, at <https://client-mauve-beta-96.vercel.app>. The repository includes [`render.yaml`](render.yaml) for setting up Render from a Blueprint.

1. Create an Atlas cluster and a database user, then allow connections from your Render service.
2. In Render, create a Blueprint from this repository and enter `MONGODB_URI`. Render generates `JWT_SECRET`.
3. Wait until the health check at `/api/v1/health` passes.
4. Create the first accounts from your own machine. Set `NODE_ENV=production`, the Atlas `MONGODB_URI`, a strong `JWT_SECRET` and a private `SEED_PASSWORD` of at least 12 characters, then run `npm run seed`. This adds the demo team and data. Everyone starts with that shared password, so change each one after signing in, or deactivate the accounts you do not need.

| Setting | Value |
| --- | --- |
| Build command | `npm ci --include=dev && npm run build` |
| Start command | `npm start` |
| Required variables | `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, `TRUST_PROXY_HOPS=1` |

Production cookies need HTTPS, which Render and Vercel provide. The session cookie is `SameSite=Strict`, so the browser must reach the app and the API on one address.

**Adding Vercel.** Import the repository with `client` as the root directory. [`client/vercel.json`](client/vercel.json) forwards `/api` to Render, so change the address there if your API lives elsewhere. Then set `ALLOWED_ORIGINS` on Render to the Vercel address, or sign-in from Vercel is refused.

To try production mode locally, set `NODE_ENV=production` and a generated `JWT_SECRET` in `.env`, then run `npm run build` and `npm start`, and open <http://localhost:4100>.

## Code0 experience

This project was developed with the [Code0 VS Code extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0). Code0 joined once the first version of OpsRelay was working, and was used for a bug fix, a full-stack feature, a security review and debugging. Each activity below links to its commit, and the task notes Code0 wrote are in [`.code0/tasks`](.code0/tasks).

**How the work went.** Every task started with a written plan. Code0 read the existing code, proposed the approach, tests and risks, and changed nothing until the plan was approved. It then worked through the tasks and reported what it ran for each one.

| # | Activity | Commit |
| --- | --- | --- |
| 1 | Fixing a wrong message, test first | [`10adb59`](https://github.com/KrishTaliyan/OPSRELAY/commit/10adb59) |
| 2 | Building the CSV export API | [`537717a`](https://github.com/KrishTaliyan/OPSRELAY/commit/537717a) |
| 3 | Building the Download CSV button in React | [`537717a`](https://github.com/KrishTaliyan/OPSRELAY/commit/537717a) |
| 4 | Security review of the export | [`537717a`](https://github.com/KrishTaliyan/OPSRELAY/commit/537717a) |
| 5 | Debugging a server error in search | [`90dbf8d`](https://github.com/KrishTaliyan/OPSRELAY/commit/90dbf8d) |

### 1. Fixing a wrong message, test first

- **Task:** when an administrator acknowledged a handoff for someone else, the app said "You now own this shift", which was wrong.
- **How Code0 helped:** it wrote a test that failed on the old message, then made the message name the real new owner.
- **Verified:** the new test failed before the fix and passed after it, together with the rest of the client tests.
- **Outcome:** a small fix in [`handoffs/api.js`](client/src/features/handoffs/api.js), and a test that keeps the bug from coming back.

### 2. Building the CSV export API

- **Task:** export the incident list while respecting the current filters and each user's permissions.
- **How Code0 helped:** it moved the MongoDB query into one function that the list and the export share, so they cannot disagree. It then added `GET /api/v1/incidents/export` with a limit of 5,000 rows. Its own test showed that the "too many incidents" error was being sent as a CSV file, and it fixed that.
- **Verified:** server tests cover filters, sorting, all three roles and the size limit. On the live site, a filtered export returned only matching incidents, and a signed-out request got a 401.
- **Outcome:** the export works for every role and contains no email addresses.

### 3. Building the Download CSV button in React

- **Task:** add the button to the incident list in the existing code style.
- **How Code0 helped:** it added the button, its loading and disabled states, the error message and the file download, reusing the existing components.
- **Verified:** client tests check that the button sends the current filters, works for a viewer, is disabled when nothing matches, and saves no file after an error.
- **Outcome:** the button is in the header of the incident list.

### 4. Security review of the export

- **Task:** make sure a spreadsheet can never run an incident title as a formula.
- **How Code0 helped:** its Security Reviewer agent checked the finished code and found a gap. A title such as `Split here;"=1+1;done` got past the first version of the protection.
- **Verified:** that exact title was added to the server tests, which pass with the corrected code in [`csv.js`](server/src/utils/csv.js).
- **Outcome:** the gap was closed before the feature was released.

### 5. Debugging a server error in search

- **Task:** the same review noticed that searching for a null character (`?search=%00`) caused a 500 error.
- **How Code0 helped:** it fixed the shared validation, so the lists and global search are all covered, and added a test.
- **Verified:** the full test suite and GitHub Actions passed. The live API answers with a 400 and "Search text cannot contain null characters."
- **Outcome:** bad input now gets a clear message instead of a server error.

### What worked well

Approving a plan first kept each change small and easy to review. Asking for a failing test before a fix, and for a separate security review, caught two problems that would otherwise have been easy to miss.

## Limitations

- **No live telemetry.** Incidents and service health come only from what people record.
- **No alerting integrations, email, SMS or push notifications.** Handoffs appear inside the app, and open pages refresh by polling.
- **SLA targets are demonstration values.** They count every hour, with no business calendar.
- **Similar incidents are matched on shared tags, title words and service,** among the 300 most recently resolved. Incidents that describe the same fault in different words are not found.
- **No self-service password recovery.** Someone who forgets their password needs an administrator to reset it.
- **Signing out clears the browser cookie,** but a copied token would stay valid until it expires. Changing the password or deactivating the account blocks it at once.
- **Sign-in limits are kept in memory,** so they reset on restart and are not shared between server instances.
- **On a standalone MongoDB,** a crash between two related writes could leave an incident change without its audit entry. Atlas and replica sets are not affected.
- **No file attachments.** The interface has one dark theme, in English.
