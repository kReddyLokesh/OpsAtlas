# OpsAtlas — Service Dependency & Runbook Intelligence

OpsAtlas is a lightweight internal engineering-operations platform built with the **MERN stack** (MongoDB, Express.js, React.js, Node.js). It gives engineering teams a single place to register services, document directed service-to-service dependencies, maintain operational runbooks, record change events, and calculate downstream operational impact when a service changes.

---

## Features & Functionality

- **JWT Authentication & Role Support**: Register, sign in, and protect all operational APIs with Bearer JWT tokens and `bcryptjs` password hashing.
- **Service Registry**: Create, search, filter (by environment, criticality, status, and linked runbook status), update, and soft-archive services.
- **Directed Dependency Graph**: Document `source depends on target` relationships with integrity checks (prevents self-dependencies, duplicate edges, and archived-service links; warns on cycles).
- **Operational Runbooks**: Create, edit, link runbooks to multiple services, track verification status (`draft`, `verified`, `needs-review`, `archived`), and mark reviews complete.
- **Change Events & BFS Impact Analysis**: Record a change event on a service and run a Breadth-First Search (BFS) reverse traversal over the dependency graph to identify all affected downstream services (with hop depth) and automatically flag linked runbooks as `needs-review`.
- **Rule-Based Operational Readiness Score**: Transparent 100-point score across 4 weighted components:
  - **30%** Ownership Completeness
  - **30%** Runbook Verification
  - **20%** Dependency Documentation
  - **20%** Review Hygiene
- **Activity Audit Log & Overview Dashboard**: Live KPI counts, readiness breakdown with actionable gaps, runbooks needing review, and recent change/activity feeds.

---

## Technology Stack

- **Frontend**: React 19, Vite, React Router DOM, Axios, Lucide React
- **Backend**: Node.js, Express.js, Mongoose, Zod (request validation), `jsonwebtoken`, `bcryptjs`
- **Database**: MongoDB
- **Testing**: Vitest, Supertest

---

## Application Architecture

```mermaid
flowchart LR
    UI["React + Vite Frontend"] -->|"HTTP / JSON (Axios + JWT)"| API["Express Routes & Middleware"]
    API -->|"Auth + Zod Validation"| CTRL["Controllers"]
    CTRL -->|"Business Logic (BFS Impact & Readiness)"| SVC["Service Layer"]
    CTRL --> MDL["Mongoose Models"]
    SVC --> MDL
    MDL --> DB[("MongoDB")]
```

### Key Design Decisions
- **Directed Edge Semantics**: Every `Dependency` edge is stored as `sourceServiceId` depends on `targetServiceId` ("Source depends on Target"). When `targetServiceId` changes, reverse-BFS finds all direct and transitive consumers.
- **Cycle Safety**: BFS maintains a `visited` set initialized with the changed service ID so cyclic dependencies terminate cleanly without duplicate results.
- **Soft Archiving**: Services and runbooks are archived (`status: 'archived'`) rather than hard-deleted to preserve change and audit history.

---

## Environment Variables

Copy `.env.example` values into `server/.env` and `client/.env`:

| Variable | Location | Description | Example |
| --- | --- | --- | --- |
| `PORT` | `server/.env` | Express server port | `5000` |
| `NODE_ENV` | `server/.env` | Runtime environment | `development` |
| `MONGODB_URI` | `server/.env` | MongoDB connection string | `mongodb://127.0.0.1:27017/opsatlas` |
| `JWT_SECRET` | `server/.env` | Secret key for signing JWTs | `replace_with_strong_secret` |
| `JWT_EXPIRES_IN` | `server/.env` | JWT expiration window | `7d` |
| `CLIENT_ORIGIN` | `server/.env` | Allowed CORS origin | `http://localhost:5173` |
| `VITE_API_BASE_URL` | `client/.env` | Backend API base URL | `http://localhost:5000/api` |

---

## Setup & Running Locally

### Prerequisites
- Node.js 20+
- MongoDB running locally on `127.0.0.1:27017` (or a MongoDB Atlas URI)

### 1. Install Dependencies
```bash
npm --prefix server install
npm --prefix client install
```

### 2. Configure Environment
Create `server/.env` and `client/.env` using `.env.example` as a template.

### 3. Seed Sample Data (Optional)
Populates sample services, directed dependencies, runbooks, and a sample change event (all clearly labelled as sample data):
```bash
npm --prefix server run seed
```
Demo login created by seed script:
- **Email**: `alice@opsatlas.local`
- **Password**: `DemoPass123!`

### 4. Start Backend & Frontend
In two terminals:
```bash
# Terminal 1: Backend API (http://localhost:5000)
npm --prefix server run dev

# Terminal 2: React Frontend (http://localhost:5173)
npm --prefix client run dev
```

---

## API Overview

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Create user account |
| `POST` | `/api/auth/login` | Authenticate & return JWT |
| `GET` | `/api/auth/me` | Return current authenticated user |
| `GET` / `POST` | `/api/services` | List/filter services or create a service |
| `GET` / `PATCH` / `DELETE` | `/api/services/:id` | Read, update, or archive a service |
| `GET` / `POST` | `/api/services/:id/dependencies` | List or add dependencies for a service |
| `DELETE` | `/api/dependencies/:id` | Remove a dependency edge |
| `GET` / `POST` | `/api/runbooks` | List/filter or create runbooks |
| `GET` / `PATCH` / `DELETE` | `/api/runbooks/:id` | Read, update, or archive a runbook |
| `GET` / `POST` | `/api/changes` | List changes or record a service change |
| `GET` | `/api/changes/:id/impact` | Compute repeatable BFS impact report |
| `GET` | `/api/dashboard/summary` | Dashboard KPIs, readiness score, recent activity |

---

## Testing Commands

```bash
# Backend unit & API integration tests (uses mongodb://127.0.0.1:27017/opsatlas_test)
npm --prefix server test

# Frontend utility tests
npm --prefix client test

# Frontend production build check
npm --prefix client run build
```

---

## Known Limitations & Future Improvements

- **Visual Graph**: The dependency view renders a structured table and per-service upstream/downstream lists rather than an interactive node-link canvas.
- **Live Integrations**: Cloud-provider discovery, repository scanning, and live telemetry ingestion are intentionally out of scope for the MVP.
- **Notifications**: Flagged `needs-review` runbooks appear in the dashboard and impact reports; Slack/email webhook alerts could be added next.

---

## Screenshots

### Operations Overview & Readiness Score
![Operations Overview](screenshots/overview.png)
![Readiness Gaps and Recent Activity](screenshots/overview-activity.png)

### Service Registry
![Service Registry](screenshots/services.png)

### Service Dependencies
![Service Dependencies](screenshots/dependencies.png)

### Operational Runbooks
![Operational Runbooks](screenshots/runbooks.png)

### Change Events & Impact Analysis
![Change Events and Impact Analysis](screenshots/changes.png)

---

## AI Development Experience (Code0)

Documented activities using the **Code0 VS Code Extension** during development, testing, and verification:

| Activity | Code0 Assistance | Independent Verification | Outcome |
| --- | --- | --- | --- |
| 1. | | | |
| 2. | | | |
| 3. | | | |
