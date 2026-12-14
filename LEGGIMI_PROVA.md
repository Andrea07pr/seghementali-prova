# seghementali-prova = TEST COPY of SegheMentali.cc

- Worker: **seghementali-prova** → https://seghementali-prova.andrea07pr.workers.dev (workers.dev only, no custom domain, no cron).
- D1 database **seghementali-prova** (4b1865ca-e129-4c78-a5b3-493b7d35f4a5) and R2 bucket **seghementali-prova-rides**, filled with a snapshot of the original data on 2026-12-14 (the Strava login was NOT copied on purpose: refreshing it here would log the original out of Strava).
- The original (worker manutenzionebici, D1 contakm, R2 seghementali-rides, domain SegheMentali.cc) is NOT touched by this copy. `safety-check.js`, `deploy.js` and the GitHub workflow refuse to deploy anything else. `backup.mjs` and `leggi-db.mjs` here use the D1 seghementali-prova.
- No secrets are in this repo (it is PUBLIC). Worker secrets live only on Cloudflare.
- Deploy from the Mac: `npm run deploy` (safety check, build, smoke test, backup of the copy, upload of seghementali-prova).
- Auto-deploy: every push to main runs safety check + build + smoke test + deploy of seghementali-prova (.github/workflows/deploy.yml). Needs repo secrets CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID.
- The rest of LEGGIMI_PER_AI.md / CLAUDE.md describes the ORIGINAL app; in this copy read "manutenzionebici" as "seghementali-prova" and "contakm" as "seghementali-prova" for the database name only (internal data names contakm/ck_ stay as they are).
