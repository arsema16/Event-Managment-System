# Tool Plan

The course guideline requires at least two tools. This project uses **GitHub** and **Figma**.

## Tools Chosen

| Area | Tool | Why we chose it | Output |
|---|---|---|---|
| Repositories | GitHub | One repository for the team; history shows who wrote what; GitHub Actions builds and tests every push; pull requests allow peer review before merging. | This repository at https://github.com/arsema16/Event-Managment-System; CI workflow in `.github/workflows/ci.yml` |
| Front-end design | Figma | Every screen was designed in Figma before writing React code. A shared component library (colours, typography, buttons, cards, form fields) was built in Figma and then translated into Tailwind utility classes. The clickable prototype covers the four main user flows: registration, event discovery and purchase, organiser studio, and admin console. | [Mela Group 6 Project](https://www.figma.com/design/qYUG4Tl84tY4okuGM4h9l2/Mela-Group-6-Project?node-id=0-1&t=N8VRkWYUxTfoorgm-1) |

## GitHub Usage

- **Repository:** https://github.com/arsema16/Event-Managment-System
- **Branching:** feature branches merged via pull requests.
- **CI pipeline:** `.github/workflows/ci.yml` runs on every push:
  - `server` job: `npm ci` → `prisma generate` → `tsc --noEmit` → `vitest run` (107 tests)
  - `client` job: `npm install` → `npm run build` (tsc + vite)
  - `docker` job: `docker compose build` (runs after both pass)
- **README:** Full setup instructions, component table, demo accounts, environment variable reference.

## Figma Usage

- **Wireframes:** Low-fidelity wireframes for all major screens (landing, event discovery, event detail, checkout, attendee dashboard, organiser studio, admin console, gate scanner).
- **High-fidelity mockups:** Pixel-accurate mockups matching the implemented React UI, using the MELA brand colours (indigo `#4F46E5`), typography (Inter / display font), and component library.
- **Shared component library:** Buttons, cards, form fields, badges, navigation sidebar, and data tables — all defined once in Figma and reused across screens.
- **Clickable prototype:** Interactive prototype linking the main user flows:
  1. Register → verify email → browse events
  2. Select event → choose tier → checkout → receive QR ticket
  3. Organiser: create event → set ticket tiers → submit for approval
  4. Admin: review event → approve / request changes

## CI/CD Workflow Summary

```
git push to main
      │
      ├── server job
      │     npm ci
      │     prisma generate
      │     tsc --noEmit
      │     vitest run (107 tests)
      │
      ├── client job
      │     npm install
      │     tsc -b && vite build
      │
      └── docker job (needs server + client)
            docker compose build
                  │
            (manual) docker compose up --build
                  │
            Render (backend) + Vercel (frontend)
            auto-deploy on push to main
```
