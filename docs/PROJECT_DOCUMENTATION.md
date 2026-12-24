# MELA – Event Ticketing and Management System
## Project Documentation

**Course:** SWEG5107 – Software Component Design  
**Team:** Group 6 – Section A, 5th Year Software Engineering  
**University:** Addis Ababa Science and Technology University  
**Submission Deadline:** 18 December 2026  

| Name | Student ID |
|---|---|
| Anasimos Derbe | ETS0151/15 |
| Arsema Tefera | ETS0160/15 |
| Arsema Tewodros | ETS0161/15 |
| Arsema Tsegay | ETS0167/15 |
| Azarya Melkamu | ETS0187/15 |

---

## 1. Project and Scope

### 1.1 Overview

MELA is a web-based event ticketing and management platform built for the Ethiopian market. Organisers create events and ticket tiers priced in Ethiopian Birr (ETB); attendees discover events, pay online through Chapa (supporting Telebirr, CBE Birr and card), and receive a digital QR ticket by e-mail and SMS. At the gate, staff scan the QR code using a built-in gate-scanner app. Admins oversee the entire platform: they moderate events, manage users, and view platform-wide analytics.

### 1.2 Scope

The system covers four main use cases:

1. **Event creation and management** – Organisers create events with multiple ticket tiers, set pricing in ETB, upload cover artwork, and submit for admin approval.
2. **Online ticket purchase** – Attendees browse the catalogue, select tickets, pay through Chapa's hosted checkout (sandbox/test mode), and receive a QR ticket by e-mail and SMS.
3. **Gate check-in** – Venue staff scan QR codes from their device; the system validates the ticket, prevents duplicate entry, and updates attendance stats in real time.
4. **Sales and attendance reporting** – Organisers see per-event revenue, tier breakdowns and daily charts; admins see platform-wide totals, user growth and transaction history, with export to PDF and Excel.

### 1.3 Technology Stack

| Layer | Technology | Reason |
|---|---|---|
| Backend | Node.js + Express + TypeScript | Lightweight, typed, well-known to the team |
| Database | PostgreSQL + Prisma ORM | Typed queries, versioned migrations, strong relational model |
| Frontend | React + Vite + TypeScript + Tailwind CSS | Fast builds, component-based, utility-first styling |
| Payments | Chapa (test mode) | Ethiopian gateway; supports Telebirr, CBE Birr, card; has a sandbox |
| Email | Resend API (production), Gmail SMTP (development) | Resend works from cloud servers; Gmail for local dev |
| SMS | AfroMessage | Reaches Ethiopian mobile numbers |
| QR | qrcode (server), qrcode.react + html5-qrcode (client) | Small, no server round-trip for scanning |
| Containerisation | Docker + docker-compose | Independent, reproducible deployment |
| CI/CD | GitHub Actions | Builds and tests on every push |

---

## 2. Tools Used and Why

### 2.1 GitHub (Repositories)

The team uses a single GitHub repository (`arsema16/Event-Managment-System`) for all source code. GitHub was chosen because:

- It gives every team member a visible commit history, which is a grading criterion.
- Pull requests enable peer review before merging.
- GitHub Actions runs the CI pipeline (type-check, test, Docker build) on every push automatically.

**Outputs:** The repository itself; `.github/workflows/ci.yml`; commit history showing contributions by each member; README with full setup instructions.

### 2.2 Figma (Front-end Design)

Figma was used to design every screen before writing React code. A shared component library (colours, typography, buttons, cards, form fields) was built in Figma and then translated into Tailwind utility classes in the React client. The clickable prototype covers the main user flows: registration, event discovery, checkout, and the organiser studio.

**Output:** [Mela Group 6 Project – Figma](https://www.figma.com/design/qYUG4Tl84tY4okuGM4h9l2/Mela-Group-6-Project?node-id=0-1&t=N8VRkWYUxTfoorgm-1)

---

## 3. Components, Provided and Required Interfaces

The backend is a modular monolith of 8 server-side components plus the React web client. Each component lives in `server/src/components/<name>/` and exposes only what its `index.ts` exports.

### 3.1 Component Table

| Component | Responsibility | Provided Interface | Required Interface |
|---|---|---|---|
| **Auth** | Registration, login, JWT issuance, role enforcement, e-mail verification, password reset, user profiles | `authRouter`, `authMiddleware`, `requireRole(roles[])`, `getUserById`, `listAdminIds` | Notifications (send verification email/OTP) |
| **Events** | Public event catalogue and search, organiser event CRUD, ticket tier management, promo codes, admin moderation, wishlist, follow/unfollow organiser | `eventsRouter`, `findEvent`, `findEvents`, `findTier`, `listActiveTiers`, `findPromoByCode`, `loadOwnedEvent`, `syncEventAggregates` | Auth, Notifications (approval/rejection emails) |
| **Ticketing** | Order creation with atomic seat reservation, pricing and fee calculation, ticket code generation, QR image, ticket wallet and booking history for attendees | `ticketingRouter`, `createOrder`, `getTicket`, `ticketQrPng`, `OrderCallbacks` (provided to Payments) | Events, Payments (via `OrderCallbacks`), Notifications, Auth |
| **Payments** | Chapa checkout initialisation, payment verification, webhook handling; settles or releases orders via `OrderCallbacks` | `paymentsRouter`, `startPayment`, `verifyAndApply`, `expireStalePending`, `isPaymentConfigured`, `GatewayError` | Auth, `OrderCallbacks` from Ticketing |
| **Notifications** | In-app notifications stored in the database; outbound e-mail (Resend/SMTP) and SMS (AfroMessage); ticket-issued message with QR attachment; deployable as a separate service | `notifyUser`, `notifyMany`, `notifyTicketIssued`, `sendEmail`, `sendSMS`, `isEmailConfigured`, `isSmsConfigured` | None (reads User and Registration rows directly) |
| **Scanner** | Validates a scanned QR or ticket code at the gate, prevents duplicate entry, records check-in timestamp, returns gate stats | `scannerRouter` | Ticketing, Events, Auth |
| **Reports** | Organiser sales dashboard (gross, fees, net, by event/tier/day), admin platform analytics, attendance report with filters, payout request; PDF and Excel export from the React client | `reportsRouter`, `organizerTotals` | Ticketing, Events, Auth, Notifications |
| **Admin** | User and organiser management, KYC verification, platform settings (fee %, approval toggle), event moderation queue, contact form handling | `adminRouter` | Auth, Reports, Ticketing, Events, Notifications |
| **Web Client** | React SPA: public site, attendee area, organiser studio, admin console, QR gate scanner using the device camera | — (calls the REST API) | REST API over HTTP |

### 3.2 Key Design Decisions

**Circular dependency resolution:** Payments needs Ticketing's `OrderCallbacks` to settle orders, and Events needs Ticketing's order counter to prevent deletion of events with sales. Both would create circular imports. The solution is dependency injection in `server/src/app.ts`: it calls `setOrderCallbacks(orderCallbacks)` and `setOrderCounter(countOrdersForEvent)` after all components are imported. No component imports another component's internal files.

**Notifications as an optional microservice:** The Notifications component can run in-process (the default for local development and tests) or as a separate HTTP service (`NOTIFICATIONS_URL` environment variable). When running as a service, the other components call it over HTTP with a shared secret (`INTERNAL_API_KEY`). This demonstrates independent deployability without requiring the extra container for local work.

---

## 4. Common Features

### 4.1 Notification Component

**Location:** `server/src/components/notifications/`

The Notifications component handles three channels:

- **In-app:** Notifications are stored in the `Notification` table and fetched by the client. The attendee dashboard shows an unread count badge.
- **E-mail:** Uses Resend API in production (works from cloud servers) and Gmail SMTP for local development. Templates are HTML with the MELA brand: ticket confirmation (with QR attachment), email verification, OTP, password reset, KYC approval, event moderation, and promotional broadcast.
- **SMS:** Uses AfroMessage (primary) or Africa's Talking (alternative). Sends a short ticket confirmation SMS on payment settlement.

**Triggers:** `notifyTicketIssued` is called when a payment settles; `notifyUser` is called by Auth (verification), Events (moderation), and Admin (KYC). Admins can broadcast to all users or organisers via the admin console.

### 4.2 Report Management Component

**Location:** `server/src/components/reports/`

The Reports component provides:

- **Organiser reports:** Gross ticket sales, platform fees, net payout, breakdown by event/tier/day, recent orders, payout settlement destination. Filters: event, date range.
- **Admin reports:** Platform totals (users, events, revenue, GMV), user and organiser growth, event and category breakdown. Filters: date range.
- **Attendance report:** Per-event check-in stats with attendee list, filterable by tier and check-in status.
- **Export:** The React client uses jsPDF + jspdf-autotable (PDF) and SheetJS (Excel) to export any report table client-side, with no server round-trip.

### 4.3 Payment Integration

**Location:** `server/src/components/payments/`

The payment flow uses Chapa's hosted checkout in test mode (no real money):

1. `POST /api/events/:id/register` reserves seats atomically and creates a `pending` transaction.
2. The buyer is redirected to Chapa's hosted page.
3. On return, the client calls `GET /api/payments/verify/:ref`, which asks Chapa for the result via their verify API.
4. If successful, `settleOrder` marks the transaction `settled`, confirms the registration, and calls `notifyTicketIssued`.
5. Unpaid orders are automatically expired after 30 minutes by a background sweep, releasing the reserved seats.

The gateway sits behind a `PaymentGateway` interface (`initialize`, `verify`), so a different provider (Stripe, Telebirr) can be substituted without changing Ticketing or Notifications.

### 4.4 Authentication and Roles

**Location:** `server/src/components/auth/`

Three roles: `attendee`, `organizer`, `admin`.

- JWT tokens are issued on login (24-hour expiry). Every protected route uses `authMiddleware` (verifies the token) followed by `requireRole([...])` (checks the role).
- Admins pass every organiser and attendee guard automatically.
- E-mail verification is required before login is fully active. OTP (6-digit, 10-minute expiry) or a verification link can be used.
- Password reset uses a time-limited token sent by e-mail.

---

## 5. Component Design Requirements

### 5.1 Component Diagram

The UML component diagram (ball-and-socket notation) is in `docs/component-diagram.puml` (source), `docs/component-diagram.svg` and `docs/component-diagram.png` (rendered). It shows all 9 components, their provided interfaces (lollipops) and required interfaces (sockets), and the two injected dependencies resolved by `app.ts`.

### 5.2 Interface Contracts

| Contract | File | Coverage |
|---|---|---|
| REST API (OpenAPI 3.0) | `docs/openapi.yaml` | 109 operations across 9 tags |
| Notifications HTTP service (OpenAPI 3.0) | `docs/notifications-openapi.yaml` | Internal API between the main server and the notifications microservice |

The OpenAPI files document every endpoint: path, method, request body schema, response schemas (including error shapes), required roles, and example values.

### 5.3 Reuse of Existing Components

| Reused Component | Used For | Why Selected |
|---|---|---|
| **Chapa SDK (HTTP)** | Payment gateway | Only Ethiopian gateway with a sandbox; supports Telebirr, CBE Birr, card; well-documented API |
| **Resend** | Production email | Works from cloud/shared-IP servers (Gmail blocks them); generous free tier; simple API |
| **nodemailer** | Development email (Gmail SMTP) | Well-maintained; zero config with a Gmail app password |
| **AfroMessage** | SMS | Reaches Ethiopian mobile numbers; token-based API; free tier available |
| **Prisma** | Database ORM | Typed queries prevent SQL injection; auto-generated migrations; supports PostgreSQL |
| **qrcode + qrcode.react** | QR generation | Small, widely used, no server round-trip for client-side rendering |
| **html5-qrcode** | QR scanning | Uses the device camera; works in a browser without a native app |
| **jsPDF + jspdf-autotable** | PDF export | Client-side; no server storage needed for generated reports |
| **SheetJS (xlsx)** | Excel export | Client-side; widely used for browser-based spreadsheet generation |
| **Recharts** | Charts | React-native; composable; small bundle size |
| **bcryptjs** | Password hashing | Industry standard; pure JavaScript (no native module needed in Docker) |
| **jsonwebtoken** | JWT | Standard library for JWT sign/verify in Node.js |

Selection criteria applied (from Chapter 5): functionality fit, licence (all MIT or Apache 2), community support (npm download counts), security track record, ease of integration, and whether a sandbox/test mode was available for payment providers.

### 5.4 Composition and Integration

**Composition style:** Hierarchical. The React client calls the API; the API composes the server components; components call each other only through their published interfaces.

**Integration pattern:** Mediated. All components are wired in one place (`server/src/app.ts`), which registers routes, injects the two circular dependencies, and starts the server. No component discovers or calls another dynamically — all wiring is explicit and visible in one file.

### 5.5 Packaging

Four Docker containers, defined in `docker-compose.yml`:

| Container | Image | Purpose |
|---|---|---|
| `db` | `postgres:16-alpine` | PostgreSQL database |
| `api` | `server/Dockerfile` | Main API (Auth, Events, Ticketing, Payments, Scanner, Reports, Admin) |
| `notifications` | `server/Dockerfile.notifications` | Notifications microservice (e-mail, SMS, in-app) |
| `web` | `client/Dockerfile` | React SPA served by nginx |

The `api` and `notifications` containers share the same database. The `api` calls `notifications` over HTTP (`NOTIFICATIONS_URL`). Without `NOTIFICATIONS_URL`, notifications run in-process (local development mode). Environment variables for secrets (Chapa key, e-mail credentials, SMS token) are never baked into images; they are injected at runtime.

### 5.6 Testing

**Location:** `server/tests/`

| Test file | Type | What it covers |
|---|---|---|
| `architecture.test.ts` | Architecture | Enforces that no component imports another component's internal files |
| `auth.test.ts` | Unit | Registration, login, JWT, roles, e-mail verification |
| `tiers.test.ts` | Unit | Ticket tier validation, pricing, capacity |
| `pricing.test.ts` | Unit | Fee calculation, promo code discounts, quote computation |
| `scan.test.ts` | Unit | Gate scan: valid ticket, duplicate, wrong event, checked-in |
| `admin.console.test.ts` | Unit | Admin user management, KYC, settings |
| `notifications.test.ts` | Unit | In-app notification creation, read/unread, broadcast |
| `public.checkout.test.ts` | Integration | Full checkout flow: reserve → pay → verify → ticket issued |
| `payments.flow.test.ts` | Integration | Payment settle, release, expiry sweep, revive after expiry |
| `checkin.contract.test.ts` | Contract | Scanner ↔ Ticketing interface contract |
| `attendee.contract.test.ts` | Contract | Ticketing ↔ Attendee pages interface contract |
| `remoteTransport.test.ts` | Contract | Main API ↔ Notifications HTTP service contract |
| `service.test.ts` | Contract | Notifications service internal key check and routing |

**Total:** 107 tests across 13 files. Run with `cd server && npm test`.

---

## 6. Live Deployment

| Resource | URL |
|---|---|
| Frontend (Vercel) | https://event-managment-system-delta.vercel.app |
| Backend API (Render) | https://event-managment-system-wk87.onrender.com |
| API Health check | https://event-managment-system-wk87.onrender.com/api/health |
| Figma Design | https://www.figma.com/design/qYUG4Tl84tY4okuGM4h9l2/Mela-Group-6-Project?node-id=0-1&t=N8VRkWYUxTfoorgm-1 |
| GitHub Repository | https://github.com/arsema16/Event-Managment-System |

---

## 7. How to Run

### With Docker
```bash
cp .env.example .env            # add Chapa, email, SMS keys (optional)
docker compose up --build       # web → http://localhost:3000, api → http://localhost:5000
docker compose exec api npm run seed   # load demo data
```

### Without Docker
```bash
# Backend
cd server
npm install
cp .env.example .env            # set DATABASE_URL and JWT_SECRET
npx prisma migrate deploy
npm run seed
npm run dev                     # http://127.0.0.1:5000

# Frontend (new terminal)
cd client
npm install
cp .env.example .env.local      # set VITE_API_URL=http://127.0.0.1:5000/api
npm run dev                     # http://127.0.0.1:3000
```

### Demo Accounts (after seed, password: `Password123!`)

| Role | Email |
|---|---|
| Admin | admin@mela.test |
| Organiser | organizer@mela.test |
| Organiser (KYC pending) | organizer2@mela.test |
| Attendee | attendee@mela.test |
