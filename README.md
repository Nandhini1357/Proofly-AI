# Proofly — AI-Powered Digital Warranty & Product Lifecycle Manager

> **Never lose a bill, miss a warranty or forget a service again.**

Proofly is a full-stack SaaS web application for organizing purchased products, digital invoices, warranties, repair expenses, maintenance schedules, and end-of-life product decisions with Google Gemini AI.

---

## Key Features

1. **Landing Page & Dual Theme (Light/Dark)** — Clean SaaS marketing page with deep navy, white, and teal styling.
2. **Authentication & Account Isolation** — Google Sign-In (Firebase Authentication) plus email/password registration, sign-in, password recovery, profile settings, and permanent account/data deletion.
3. **Interactive Dashboard** — Registered product KPIs, active/expiring/expired warranty counts, purchase & repair expense totals, Recharts visualizations, upcoming maintenance, recent activities, clearly labeled demonstration portfolio toggle, and live AI insights.
4. **AI-Powered Invoice Scanner** — Upload PDF, JPG, or PNG receipts; Gemini extracts only visible facts and explicitly asks for missing fields before saving both the product and original private file.
5. **Digital Product Management & Digital Product Passport** — Full CRUD, search/filter/sort across Electronics, Appliances, Accessories, Vehicles, and Others, private invoice/warranty document vault, repair logs, ownership timeline, and **1-click PDF Passport export**.
6. **Smart Warranty Tracker & AI Claim Generator** — Automatic expiry date calculation, semantic status indicators (Green: Active, Orange: Expiring Soon, Red: Expired, Grey: Unknown), 30/15/7/1-day reminder alerts, monthly calendar, and editable warranty claim email drafting.
7. **AI Repair Assistant** — Safe troubleshooting steps, safety precautions, likely causes, warranty eligibility checks, and transparent repair cost ranges.
8. **AI Repair vs. Replacement Analyzer** — Editable cost and lifespan assumptions with side-by-side Recharts cost comparison and projected savings.
9. **AI Resale Value Estimator** — Modeled private-party resale range and depreciation curve clearly labeled as heuristic estimates.
10. **Maintenance Management** — Service scheduling, calendar view, completion logging, expense tracking, and one-click AI care suggestions.
11. **Analytics & Reports** — Monthly expenses, category budgets, warranty distribution, asset depreciation, and estimated warranty claim savings.
12. **E-Waste Management** — Data-wipe checklists, hazardous component warnings, donation options, and certified recycling program guidance.

---

## Architecture & Tech Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Recharts, Lucide React, jsPDF
- **Backend:** Express.js (`server.ts`) running on Node.js (`tsx`), cleanly modularized into:
  - `src/db/` — Relational SQL schema (`schema.ts`), Drizzle ORM (`index.ts`), and repository (`repository.ts`)
  - `src/services/gemini.ts` — Server-side `@google/genai` integration (`gemini-4-hydrogen`)
  - `src/services/storage.ts` — Private file storage abstraction (local private directory, designed for drop-in Amazon S3 swap)
  - `src/middleware/auth.ts` — Server-side Firebase Admin ID token & HMAC-SHA256 Bearer verification
  - `src/lib/warranty.ts` — Pure domain calculations & input validation
- **Database:** Cloud SQL for PostgreSQL (managed relational SQL provisioned in AI Studio)
- **Authentication:** Firebase Authentication (Google Sign-In) + server-side `scrypt` email/password auth

### Migrating to Spring Boot, MySQL & AWS

The application is structured with clear service boundaries so teams deploying outside AI Studio can migrate cleanly:

1. **Database (`src/db/schema.ts` -> MySQL / JPA):** All 6 tables (`users`, `products`, `documents`, `repairs`, `maintenance_schedules`, `activities`) use standard relational foreign keys and cascading deletes that map 1:1 to MySQL tables and Spring Data JPA entities.
2. **Backend (`server.ts` -> Spring Boot + Spring Security JWT):** REST routes under `/api/*` follow resource-oriented conventions (`/api/products`, `/api/repairs`, `/api/maintenance`, `/api/ai/*`) and authenticate via `Authorization: Bearer <token>`.
3. **File Storage (`src/services/storage.ts` -> Amazon S3):** Replace `savePrivateFile`, `readPrivateFile`, and `deletePrivateFile` with S3 `PutObject`, `GetObject`, and `DeleteObject` calls using private buckets and pre-signed or server-proxied downloads.
4. **Deployment (AWS EC2 / Cloud Run):** Run `npm run build` followed by `NODE_ENV=production npm start` behind Nginx/ALB with TLS and environment secrets configured on the host.

---

## Environment Variables

See `.env.example`:

- `GEMINI_API_KEY` — Server-side Google Gemini API key (configured via AI Studio Secrets)
- `APP_URL` — Hosted application URL
- `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME` — Cloud SQL PostgreSQL runtime credentials
- `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD` — Drizzle Kit schema migration credentials (dev only)

---

## Local Installation, Execution & Testing

```bash
# 1. Install dependencies
npm install

# 2. Push relational database schema (requires SQL_ADMIN_* env vars)
npx drizzle-kit push --config=src/db/drizzle.config.ts --force

# 3. Start development server on port 3000
npm run dev

# 4. Run core unit tests (warranty calculations, validation, depreciation, auth crypto)
npm test

# 5. Type-check and build for production
npm run lint
npm run build
NODE_ENV=production npm start
```
