# LATTICE MVP

LATTICE is a civic road-damage reporting and response platform. This interactive prototype demonstrates citizen reports, photo previews, reviewer decisions, duplicate linking, public issue tracking, and authority status updates. The deployed site is a static React website; report and issue changes exist in browser memory only and reset when the page refreshes.

## Current scope

- Visitors can enter demo workspaces as a citizen, reviewer, or authority without creating an account.
- Citizens can create an in-session road report with a photo preview and map coordinates.
- Reviewers can verify or reject demo reports. A verified report creates a public issue or attaches to a nearby issue of the same category.
- Authorities can change demo issue statuses and see the session's status history.
- Photo selection is preview-only. Database and persistent photo storage are deliberately kept in the draft folder and are not part of the deployed demo.
- Demo duplicate suggestions match the same issue category. PostGIS distance matching is part of the storage/backend draft. The AI model and NGO workflow are future milestones; the application does not claim to run AI yet.

The first supported review categories include the four road-damage classes in RDD2022 (potholes and three crack types). Other hazard categories can also be reported and reviewed without claiming model coverage.

## Deploy on Vercel

The repository deploys the Vite frontend as a static site on Vercel. It requires no database, Blob store, or environment secrets for the current demo.

1. Import the `LATTICE` GitHub repository in Vercel and keep the Root Directory at the repository root.
2. Keep the build command and output directory from `vercel.json`: the site is built from `frontend/` and published from `frontend/dist`.
3. Deploy without adding database or photo-storage credentials. The deployed website clearly identifies itself as an interactive prototype; its demo data resets when a visitor refreshes the page.

## Run locally

Requirements: Node.js 20.19+ or 22.12+.

Run the interactive prototype:

```powershell
cd frontend
npm install
npm run dev
```

Open the Vite URL shown in the terminal. Choose a demo workspace; actions are kept in memory until the browser page refreshes.


## Project structure

```text
frontend/       React + TypeScript responsive client and in-memory demo flows
drafts/storage/  Draft database, image-storage, and backend reference work
```

## Demo interactions

The prototype includes role-based views for report submission, review, duplicate linking, and issue status history. These actions use in-memory demo data and do not call a server API.

## Next milestones

1. Complete and review the storage design draft before connecting a database or image store.
2. Evaluate a road-damage model on a held-out local sample, then expose AI results as suggestions for human review.
3. Add notifications, analytics, and a volunteer workflow after the core lifecycle is stable.

## Current limitations

- Demo accounts and changes are temporary and reset after refresh.
- No database or report photo is saved by the deployed prototype.
- The backend reference is intentionally not wired into the deployed website.
- Role-based access is simulated for the demo; there are no real user accounts or access controls.
- No external agency integration or live government service connection is included.
