# LATTICE

LATTICE is a web platform for reporting road hazards, reviewing community submissions, coordinating volunteer support, and tracking repair progress. The Vercel deployment serves a React website and a FastAPI backend from the same domain.

## Roles and accounts

- Citizens create their own accounts and submit reports.
- An AI model provides an initial road-damage category and rough severity suggestion; reviewers receive accounts from an administrator and verify or reject reports.
- Authorities receive accounts from an administrator and update issue status.
- NGOs and volunteers receive accounts from an administrator, take unresolved issues, record community activity, and escalate hazards.
- Administrators create staff accounts and manage account access.

Passwords must contain at least 12 characters and are stored as Argon2 hashes. Temporary staff passwords must be changed before the account can use the rest of the platform. Role access is enforced by the backend.

## Vercel and Neon setup

The repository is configured as two Vercel services on one website: the React website builds from `frontend/`, and the FastAPI service runs from `backend/`. API requests keep the `/api/...` path and are routed to FastAPI; all other requests go to the website. In Vercel, set the project root to the repository root so it reads `vercel.json` and deploys both parts under the website's domain. Vercel Services are currently in beta and available on all plans.

Create a Neon project on the Free plan and choose a region that supports Neon Object Storage (Singapore is the closest listed region for India). Neon Free currently includes 100 CU-hours and 1 GB of Postgres storage per project, plus 5 GB of object storage. It scales the database to zero after five minutes of inactivity, so the first request after an idle period can be slower. Usage beyond free allowances may require a paid plan.

Configure the Neon project before enabling submissions:

1. Copy the **pooled** Postgres connection string from the Neon Console and add it as `DATABASE_URL` in Vercel. Use the URL as provided, including its SSL setting.
2. Enable PostGIS by running `CREATE EXTENSION IF NOT EXISTS postgis;` in the Neon SQL Editor. The API also runs this command on startup.
3. Open the project's **Object Storage** tab and create a **private** bucket named `lattice-private`.
4. Create a Neon Object Storage credential scoped to `storage:read` and `storage:write`. Add the four values shown by Neon to the Vercel project's **Production** environment:

```text
AWS_ENDPOINT_URL_S3=<branch storage endpoint>
AWS_ACCESS_KEY_ID=<Neon storage credential ID>
AWS_SECRET_ACCESS_KEY=<Neon storage secret>
AWS_REGION=<region returned by Neon>
LATTICE_STORAGE_BUCKET=lattice-private
JWT_SECRET=<random secret with at least 32 characters>
ADMIN_SETUP_SECRET=<separate random secret with at least 32 characters>
```

Keep the Neon storage credentials only in the FastAPI/Vercel server environment. Never add them to a `VITE_` variable, browser code, or source control. The app uses its own role-aware accounts and passwords; Neon supplies the hosted database and private photo storage.

After the first deployment, open LATTICE and choose **First-time administrator setup**. Create the first administrator with a personal email and password. Remove `ADMIN_SETUP_SECRET` from Vercel after setup; the bootstrap endpoint also closes automatically once the first account exists. Never put real passwords or production secrets in Git or send them in chat.

Citizens may register themselves. Reviewer, authority, NGO/volunteer, and additional administrator accounts can only be created in the administrator's **User management** page. The administrator sets a temporary password and gives it to the account owner through a private channel; the owner must replace it on first sign-in.

## Local development

Requirements: Node.js 20.19+ or 22.12+, Python 3.12+, and Docker.

1. Start local PostGIS: `docker compose up -d`.
2. Copy `.env.example` to `.env` and replace `JWT_SECRET` and `ADMIN_SETUP_SECRET` with random values.
3. Install the API dependencies: `python -m pip install -e ./backend`.
4. Start the API: `python -m uvicorn backend.app.main:app --reload --port 8000`.
5. In another terminal, run `cd frontend`, `npm install`, then `npm run dev`.

The Vite development server proxies `/api` requests to the local FastAPI server. Without the four `AWS_*` settings, local image uploads are saved in `uploads/`. To use Neon Object Storage in local development, set those four variables and create the private bucket first.

## Data handling

Reports, verified issues, account records, review decisions, volunteer assignments, community activity, and status history are stored in Neon Postgres. Report and repair photographs are normalized and stored in the private Neon Object Storage bucket; report photos are served only to the reporter and authorized reviewers, authorities, or administrators. Public issue coordinates and repair status are visible without exposing account details or private report photos. AI suggestions are advisory and never approve a report or determine whether an issue is safe.

The backend creates the initial application schema and adds new account fields to an existing schema safely. The website and API use the same origin, so browser requests do not need a separate public API host.
