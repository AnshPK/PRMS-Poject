# PRMS — Project Resource Management System

A full-stack enterprise web app for managing projects, resources, and cross-department collaboration across a 3-tier hierarchy: **PMO → Department Head → Employee**.

---

## Stack

- **Backend:** Node.js + Express + PostgreSQL
- **Frontend:** React + React Router + react-hot-toast + lucide-react
- **Auth:** JWT + bcrypt + email verification
- **Email:** Nodemailer (SMTP)

---

## Prerequisites

- Node.js 18+
- PostgreSQL 14+
- A Gmail account (or SMTP provider) for email notifications

---

## Setup

### 1. Database

```sql
CREATE DATABASE prms_db;
```

### 2. Backend

```bash
cd backend
cp .env.example .env
# Fill in your DB credentials and SMTP settings in .env
npm install
npm run db:migrate    # Creates all 10 tables
npm run db:seed       # Seeds departments + default PMO user
npm run dev           # Starts on http://localhost:5000
```

**Default PMO login after seed:**
- Email: `pmo@prms.com`
- Password: `Admin@123`

### 3. Frontend

```bash
cd frontend
npm install
npm start             # Starts on http://localhost:3000
```

---

## Environment Variables (backend/.env)

| Variable | Description |
|---|---|
| `DB_HOST` | PostgreSQL host (default: localhost) |
| `DB_PORT` | PostgreSQL port (default: 5432) |
| `DB_NAME` | Database name |
| `DB_USER` | Database user |
| `DB_PASSWORD` | Database password |
| `JWT_SECRET` | Secret key for JWT signing — use a long random string |
| `JWT_EXPIRES_IN` | Token expiry (default: 7d) |
| `SMTP_HOST` | SMTP host (e.g. smtp.gmail.com) |
| `SMTP_PORT` | SMTP port (587 for TLS) |
| `SMTP_USER` | SMTP username / email |
| `SMTP_PASS` | SMTP password or App Password |
| `EMAIL_FROM` | From address shown in emails |
| `CLIENT_URL` | Frontend URL (http://localhost:3000) |
| `PORT` | Backend port (default: 5000) |
| `NODE_ENV` | development / production |

> **Gmail tip:** Enable 2FA on your Google account, then generate an App Password at myaccount.google.com/apppasswords. Use that as `SMTP_PASS`.

---

## Role System

| Role | Key Permissions |
|---|---|
| `pmo` | Create projects, send resource requests, view everything |
| `department_head` | Respond to requests, allocate team, mark stages done |
| `employee` | View their own assigned projects only |

---

## API Endpoints

### Auth
- `POST /api/auth/register` — Register (triggers email verification)
- `GET /api/auth/verify-email?token=xxx` — Verify email
- `POST /api/auth/login` — Login → returns JWT
- `POST /api/auth/forgot-password` — Send reset link
- `POST /api/auth/reset-password` — Reset with token
- `GET /api/auth/me` — Get current user

### Projects
- `GET /api/projects` — List (role-filtered)
- `GET /api/projects/stats` — PMO dashboard stats
- `POST /api/projects` — Create (PMO only)
- `GET /api/projects/:id` — Full detail (role-filtered)
- `PATCH /api/projects/:id` — Update (PMO only)

### Resource Requests
- `GET /api/requests` — List
- `GET /api/requests/:id` — Detail with rounds
- `POST /api/requests/:id/respond` — Dept Head: accept/counter/reject
- `POST /api/requests/:id/pmo-respond` — PMO: accept/reject counter

### Stages
- `PATCH /api/stages/:id/complete` — Mark stage done
- `POST /api/stages/:id/return` — Raise stage return
- `PATCH /api/returns/:id/resolve` — Resolve a return

### Departments & Users
- `GET /api/departments` — List departments
- `GET /api/departments/:id/capacity` — Team capacity view
- `GET /api/users` — List users (role-filtered)
- `PATCH /api/users/:id/toggle-active` — Activate/deactivate (PMO)

### Documents
- `POST /api/documents` — Upload (multipart/form-data)
- `DELETE /api/documents/:id` — Delete own document

### Notifications
- `GET /api/notifications` — Get with unread count
- `PATCH /api/notifications/:id/read` — Mark one read
- `PATCH /api/notifications/read-all` — Mark all read

---

## Project Structure

```
prms/
├── backend/
│   ├── src/
│   │   ├── config/       # DB pool, migrate, seed
│   │   ├── controllers/  # auth, projects, requests, stages, users, documents
│   │   ├── middleware/   # auth (JWT), validate (express-validator)
│   │   ├── routes/       # auth.js, api.js
│   │   ├── services/     # emailService, notificationService
│   │   └── server.js
│   ├── uploads/          # Uploaded files (gitignored)
│   └── .env.example
└── frontend/
    └── src/
        ├── components/
        │   ├── common/   # Sidebar, UI primitives (Button, Card, Modal…)
        │   └── shared/   # ProjectCard, StagePipeline
        ├── pages/        # Login, Register, Dashboard, Projects, ProjectDetail, CreateProject, Requests, Misc
        ├── services/     # axios api.js
        └── store/        # AuthContext
```

---

## Sprint Roadmap

- ✅ Sprint 1 — Auth, DB, roles, email verification
- ✅ Sprint 2 — Projects CRUD, stage pipeline, project detail
- ✅ Sprint 3 — Resource requests, negotiation rounds, allocations
- ✅ Sprint 4 — Documents upload, stage returns, notifications
- 🔲 Sprint 5 — Polish, filters, capacity charts, mobile responsiveness
