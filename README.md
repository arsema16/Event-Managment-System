# MELA - Event Ticketing and Management System

SWEG5107 Software Component Design group project (project P5), Addis Ababa Science and Technology University, Department of Software Engineering, Section A. Organisers create events and ticket types, attendees buy tickets with a sandbox payment and receive a QR ticket by e-mail and SMS, the QR is scanned at the gate, and admins and organisers get sales and attendance reports.

## Team

| Name | ID |
|---|---|
| Anasimos Derbe | ETS0151/15 |
| Arsema Tefera | ETS0160/15 |
| Arsema Tewodros | ETS0161/15 |
| Arsema Tsegay | ETS0167/15 |
| Azarya Melkamu | ETS0187/15 |

## Documents

- UI design (Figma): [Mela Group 6 Project](https://www.figma.com/design/qYUG4Tl84tY4okuGM4h9l2/Mela-Group-6-Project?node-id=0-1&t=N8VRkWYUxTfoorgm-1)
- **Project documentation (Deliverable 1):** [docs/PROJECT_DOCUMENTATION.md](docs/PROJECT_DOCUMENTATION.md)
- Tool plan: [docs/TOOL_PLAN.md](docs/TOOL_PLAN.md)
- UML component diagram: [docs/component-diagram.puml](docs/component-diagram.puml)
- REST contract (OpenAPI, all 109 operations): [docs/openapi.yaml](docs/openapi.yaml)
- Notifications service contract: [docs/notifications-openapi.yaml](docs/notifications-openapi.yaml)

## Components

The API is one deployable container made of components, except Notifications, which runs in its own container (see Packaging). Each lives in `server/src/components/<name>/` and exposes only what its `index.ts` exports. The header of each `index.ts` states its responsibility, what it provides and what it requires. A test (`server/tests/architecture.test.ts`) fails if one component imports another component's internal files.

| Component | Responsibility | Provided interface | Required interface |
|---|---|---|---|
| Auth and roles | Registration, login, JWT, roles (`attendee`, `organizer`, `admin`), e-mail verification, password reset | `authRouter`, `authMiddleware`, `requireRole`, user queries | Notifications |
| Events | Events, ticket tiers, promo codes, public catalogue and search, organiser event management, admin moderation, saved events and followed organisers | `eventsRouter`, `findEvent`, `findTier`, `findPromoByCode`, `loadOwnedEvent` | Auth, Notifications |
| Ticketing | Orders, atomic seat reservation (no overselling), pricing and fees, ticket codes, QR image, ticket wallet and booking history | `ticketingRouter`, `createOrder`, `getTicket`, `ticketQrPng`, `OrderCallbacks` | Events, Payment adapter, Notifications, Auth |
| Payment adapter | Starts a Chapa checkout, verifies the payment, handles the webhook, then settles, releases or expires the order. Chapa sits behind a `PaymentGateway` interface | `paymentsRouter`, `startPayment`, `verifyAndApply`, `PaymentGateway` | Auth, `OrderCallbacks` from Ticketing |
| Notifications | In-app notifications, e-mail, SMS, the ticket-issued message with the QR. Deployable on its own | `notifyUser`, `notifyTicketIssued`, `sendEmail`, `sendSMS`, and the HTTP contract in `docs/notifications-openapi.yaml` | none (reads user and registration rows) |
| Gate scanner | Validates a scanned QR or ticket code, detects duplicates, checks the ticket in, keeps the scan log and gate stats | `scannerRouter` | Ticketing, Events, Auth |
| Reports | Sales, revenue and attendance reports with filters and the platform analytics, with PDF and Excel export in the client | `reportsRouter`, `organizerTotals` | Ticketing, Events, Auth, Notifications |
| Admin | Users, organiser KYC, platform settings, contact form | `adminRouter` | Auth, Reports, Ticketing, Events, Notifications |
| Web client | React app: public site, attendee area, organiser studio, admin console, QR gate scanner | none | the REST API |

**Composition style:** hierarchical. The client calls the API, the API composes the components, and components call each other only through their provided interfaces.

**Integration pattern:** mediated. The components are wired together in one place, `server/src/app.ts`. Two dependencies would be circular (Payments needs Ticketing's order callbacks, Events needs Ticketing's order counter), so `app.ts` injects them with `setOrderCallbacks` and `setOrderCounter`. All components share one PostgreSQL database through Prisma.

**Packaging:** compose runs four containers: `db` (PostgreSQL), `api`, `notifications` and `web`. Notifications has its own image (`server/Dockerfile.notifications`). The API calls it over HTTP (`NOTIFICATIONS_URL`, shared secret `INTERNAL_API_KEY`), and without `NOTIFICATIONS_URL` it runs in-process, which is how local development and the tests work. The e-mail and SMS credentials exist only in the notifications container.

**Known limitation:** the other seven components (auth, events, ticketing, payments, scanner, reports, admin) are a modular monolith. They are separate in code and a test enforces the boundaries, but they ship in one image, not one image each. A few components also read tables owned by another component (for example Ticketing updates `TicketTier.sold` inside the order transaction).

## Reused components

| Reused | Used for | Why |
|---|---|---|
| Chapa (test mode) | Payment gateway for Ethiopia: Telebirr, CBE Birr, cards | Local gateway with a sandbox, so no real money moves |
| nodemailer + Gmail | E-mail | Well-maintained library, works with an app password |
| AfroMessage (alt. Africa's Talking SDK) | SMS | Reaches Ethiopian numbers |
| Prisma + PostgreSQL | Data access and migrations | Typed queries and versioned migrations |
| qrcode, qrcode.react, html5-qrcode | Generate and scan QR codes | Small, widely used, no server round trip for scanning |
| jsPDF, SheetJS (xlsx), Recharts | PDF and Excel export, charts | Export and charts run in the browser |
| Express, React, Vite, Tailwind | Frameworks | Standard stack the team knows |
| Vitest, Supertest | Tests | Fast TypeScript test runner and HTTP assertions |

## Run

With Docker (database, API and web client):
```bash
cp .env.example .env            # optional: add Chapa, e-mail and SMS keys
docker compose up --build       # web http://localhost:3000, api http://localhost:5000 (notifications is internal)
docker compose exec api npm run seed   # optional: load the demo data
```

Without Docker:
```bash
cd server
npm install
cp .env.example .env            # set DATABASE_URL and JWT_SECRET
npx prisma migrate deploy
npm run seed                    # demo data
npm run dev                     # http://127.0.0.1:5000

cd ../client
npm install
cp .env.example .env.local
npm run dev                     # http://127.0.0.1:3000
```

`GET /api/health` shows whether the database, e-mail, SMS and Chapa are configured. It never returns secrets.

## Demo accounts (after `npm run seed`, password `Password123!`)

| Role | Account |
|---|---|
| Admin | `admin@mela.test` |
| Organiser | `organizer@mela.test`, `organizer2@mela.test`, `organizer3@mela.test` (KYC pending) |
| Attendee | `attendee@mela.test`, `attendee2@mela.test` |

The seed contains Ethiopian events and venues, ETB prices and no orders. Photos are from Wikimedia Commons; credits are in [docs/IMAGE_CREDITS.md](docs/IMAGE_CREDITS.md).

## Payments (Chapa, test mode)

1. Create a Chapa account and switch to test mode. Copy the secret key from Settings, API.
2. In `server/.env` set `CHAPA_SECRET_KEY`. Optional: `CHAPA_WEBHOOK_SECRET`, `APP_URL`, `API_PUBLIC_URL`.
3. Restart the API. Without a key, checkout answers HTTP 503 and no seats are reserved.

The code uses Chapa API v2 (`https://api.chapa.global/v2`). Flow: `POST /api/events/:id/register` reserves seats and creates a pending order, the buyer pays on Chapa's page, and `GET /api/payments/verify/:ref` (or the webhook) asks Chapa for the result and issues the ticket once. Unpaid orders are released after 30 minutes. Chapa v2 only accepts an HTTPS `return_url`, so on plain `http://localhost` the buyer stays on Chapa's receipt page and opens My Tickets; set `APP_URL` to an HTTPS address to be redirected back.

## E-mail and SMS

- With Docker, put these keys in the root `.env`; compose passes them to the notifications container only. Without Docker, put them in `server/.env` and leave `NOTIFICATIONS_URL` unset.
- E-mail: set `EMAIL_USER` and `EMAIL_PASS` (a Gmail app password), or `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`.
- SMS: set `AFROMESSAGE_TOKEN`, `AFROMESSAGE_IDENTIFIER` and, if your account needs it, `AFROMESSAGE_SENDER`. Africa's Talking is the alternative (`AT_API_KEY`, `AT_USERNAME`, `SMS_PROVIDER=africastalking`).
- Send yourself a test: `cd server && npm run test:email -- you@example.com` and `npm run test:sms -- 0911223344`.

The ticket e-mail (with the QR) and the ticket SMS are sent when a payment settles. A failed send is logged and never blocks checkout.

## Tests

```bash
cd server && npm test     # Vitest: unit, contract and architecture tests
cd client && npm run build && npx eslint src
```

The server has 107 tests across 13 files. They cover pricing, auth and roles, tiers, the gate scan, the payment flow, notifications (including the HTTP transport and the internal service key check), the admin console and the component boundaries. Contract and integration tests between components: `checkin.contract`, `attendee.contract`, `payments.flow`, `public.checkout`, and the notifications `remoteTransport` and `service` tests. The client has no automated tests. CI (`.github/workflows/ci.yml`) type-checks, tests and builds on every push and runs `docker compose build`.

## Folder layout

```
client/    React app (pages/, components/, layouts/, lib/)
server/    API (src/components/, src/shared/, src/scripts/, prisma/, tests/)
docs/      component diagram (.puml, .svg, .png), OpenAPI contracts, tool plan, image credits
docker-compose.yml, render.yaml, .github/workflows/ci.yml
```

## Citations and AI use

Libraries and services are listed under "Reused components". Images are from Wikimedia Commons (see `docs/IMAGE_CREDITS.md`). All data is synthetic.

AI tools such as ChatGPT and Gemini were used to assist with development, problem-solving, code suggestions, and debugging. The team directed the development process and is responsible for reviewing, understanding, and testing the final implementation. Every team member must be able to explain the code they own.