# LATTICE storage and backend — draft

Status: draft only. The deployed LATTICE website is a static interactive prototype and does not use this backend, a database, or persistent photo storage.

## Scope to decide

- Persist community accounts, reports, verified issues, reviewer notes, and status history.
- Keep uploaded road photos private and serve them only to the reporter and authorized review roles.
- Store coordinates in a geographic format that supports nearby-issue matching.
- Define retention, deletion, privacy notice, access roles, audit history, and backup/restore behavior before collecting real submissions.

## Implementation notes

The `backend/` folder and adjacent deployment examples are preserved reference work from the earlier MVP. They are not connected to the front end or included in the Vercel static output. Treat the code and provider choices as unfinished until the data model, privacy rules, and deployment environment are reviewed.

Before enabling persistent storage, choose and provision a PostGIS-capable PostgreSQL service and a private image store, add schema migrations, configure server-side credentials in the deployment environment, and test authorization and recovery. Do not add real user records or credentials to this draft.
