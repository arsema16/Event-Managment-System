# Mela Client

React 19 + Vite + TypeScript + Tailwind CSS single-page app for the Mela event ticketing system
(public site, attendee, organizer and admin areas).

## Run

    npm install
    npm run dev      # http://127.0.0.1:3000
    npm run build    # type-check + production build into dist/

Set `VITE_API_URL` to the backend base URL (default `http://127.0.0.1:5000/api`).

## Layout (`src/`)

- `pages/<area>/` screens: public, auth, attendee, organizer, admin
- `components/<area>/` components shared inside one area, `components/ui/` common UI pieces
- `layouts/` page shells (public, dashboard sidebars)
- `lib/` API client, auth context, formatting and report export helpers
- `App.tsx` routes, `main.tsx` entry point
