# Tool plan

The guideline asks for at least two tools and a short statement of which ones were chosen and why.

| Area | Tool | Why we chose it | Output |
|---|---|---|---|
| Repositories | GitHub | One repository for the team, history shows who wrote what, and GitHub Actions builds and tests every push. | This repository; CI workflow in `.github/workflows/ci.yml` |
| Front-end design | Figma | Wireframes and high-fidelity mockups for every screen were designed first, and the React client was built to match them. | Figma file: https://www.figma.com/design/qYUG4Tl84tY4okuGM4h9l2/Mela-Group-6-Project |

## What the team still has to add

These are outputs only the team can produce. Fill them in before submission and delete anything that is not true.

- Figma: link to the clickable prototype, and a note on the shared component library.
- GitHub: branch-per-feature and pull-request history (the guideline checks that every member made meaningful commits and owns at least one component).
- Any extra tool the team actually used (Jira or Trello board, Visio workflows, Colab notebook, Power BI dashboard). None of these is in the repository today.

## CI/CD workflow (for a Visio or draw.io diagram if the team chooses Visio)

push to GitHub -> `server` job (npm ci, prisma generate, tsc, vitest) and `client` job (npm ci, build) -> `docker` job (docker compose build) -> run with `docker compose up`.
