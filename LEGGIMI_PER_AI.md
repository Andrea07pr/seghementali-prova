# SegheMentali.cc — read this first (for the AI helper)

## 1. The owner and how to work with him
- Andrea, Italian, cyclist. **Not a developer.** Explain in plain words, short replies, numbered steps, one step at a time.
- **Always reply to him in English**, even when he writes in Italian. (The app itself stays in Italian.)
- **Never change code without asking first.** When he lists wishes, collect them and summarise; start only when he says "vai" / "ok" / "go".
- Deliver every change as: edit files in `src/` → `node build.js` (must print OK) → tell him "paste `dist/worker.js` into Cloudflare and press Deploy".
- Never ask him to paste passwords/tokens in chat. Never print secret values.
- Do not rewrite or "improve" working code. Small, targeted edits only.

## 2. What the app is
A personal web app for his bikes and training, in Italian. Until 24/11/2026 it was called **Contakm** (internal names still say `contakm`/`ck_`: keep them, the saved data depends on them).
- **Attività**: Strava activities, stats, calendar, detail page (map, charts, climbs, power), eFTP per ride, delete/hide activity, upload Apple Watch rides to Strava.
- **Bici**: km/hours of each bike component, wear by period, punctures, costs, archive. A bike's totals count each ride once (never the sum of components).
- **Potenza**: best powers and power curve.
- **Analisi**: route planner (GPX/TCX file or link: Komoot, Strava, RideWithGPS, any page with a GPX), climbs, road surface (Overpass/OSM), weather and wind, time estimate with physics (CP/W′ model, bike weights, e-bike Bosch 3 levels), target time, race plan (printable/shareable, feed stations, carbs), Strava segments, route and segment archive. Its tiles can be collapsed/moved, with presets.
- **Salute**: Apple Health data sent by the iPhone app *Health Auto Export* (HAE): day (minute-by-minute), week, month, year, multi-year, compare years; workouts from the Watch with duplicate check against Strava.
- **Karoo** (Hammerhead Karoo 3) via intervals.icu: it has priority over the other sources.
- Logo: SVG "SM + .CC" in src/app.html header and LOGO_SVG/ICON_SVG/ICON_PNG in src/worker.js (routes /favicon.svg, /apple-touch-icon.png). Images cannot be loaded from a folder: they must be inside the code.
- Every page can be customised (✎ Personalizza: ↑ ↓ move, 🚫 hide), page order and start page too. Day/night theme button (☾/☀︎) fixed top right.

## 3. Where it runs
- One **Cloudflare Worker** called `manutenzionebici` → https://manutenzionebici.andrea07pr.workers.dev (password login).
- One **D1 database** `contakm`, binding name `DB`. Tables: `docs` (JSON documents by path), `kv` (big blobs, tokens), `rawin` (queue of raw HAE data).
- Deploy = Cloudflare dashboard → Workers & Pages → manutenzionebici → **Edit code** → select all → paste `dist/worker.js` → **Deploy**.
- Secrets (Cloudflare → Settings → Variables and Secrets), names only: `APP_PASSWORD`, `STRAVA_CLIENT_ID`, `STRAVA_CLIENT_SECRET`, `INTERVALS_API_KEY`, `INTERVALS_ATHLETE_ID`, `HEALTH_TOKEN`, `RWGPS_API_KEY`, `RWGPS_AUTH_TOKEN`.

## 4. Files
| Path | What it is |
|---|---|
| `src/app.html` | page skeleton; `@@STYLE@@` and `@@SCRIPT@@` mark where CSS and JS go |
| `src/style.css` | all styles (dark theme = `:root[data-theme=dark]` + `prefers-color-scheme`) |
| `src/js/NN-*.js` | the app script cut in 28 pieces, joined in name order (a piece can start/end inside a function: normal) |
| `src/shim.js` | gives the app `window.claude` (db, Strava, downloads) by calling the Worker `/api/...` |
| `src/worker.js` | the Cloudflare Worker (login, Strava OAuth/proxy, intervals, Komoot, RWGPS, GPX fetch, D1, HAE ingest, uploads). `__HTML__` = where the page is inserted |
| `build.js` | joins everything → `dist/seghementali.html` and `dist/worker.js`, checks syntax |
| `test/server.mjs` | local fake server (fake D1/Strava), password `prova123` |
| `backup.mjs` | downloads a full backup of the live data into `backups/` |
| `VERSIONE.txt` | current version line; add one line per change |

Main pieces: 01 Strava/bikes sync · 02 component stats · 03 bike page, power data · 04 power page · 05 components/costs, activity list loading · 06–07 activity lists/calendar · 08–10 activity detail, maps, GPX, upload to Strava · 11–13 Health (HAE processing, Watch workouts, duplicates, home cards, Salute page) · 14 Karoo + page layout (ly*) · 15 file import (GPX/FIT/TCX) · 16–17 health charts (hBars/hHover), Analisi link/file loading · 18–23 Analisi (segments, maps mm*, race plan, estimate, archive ar*/sa*, presets) · 24 profile (FTP/weight history, eFTP) · 25 modal windows · 26–28 all click/change/input handlers and boot.

Code style: plain JavaScript, no framework, no libraries. Global state object `S`. `render()` rebuilds `#main` from `view*()` functions returning HTML strings. Buttons use `data-act="name"`, handled in the big click handler (pieces 26–28). Charts and maps are hand-made SVG.

## 5. Data (D1 `docs` paths)
- `acts/y_YYYY` activity list (compact arrays `[id,start_local,sport,dist_m,moving_s,elev_m,name,avg_speed,place]`); `rides/<bikeId>_YYYY` rides per bike; `bikes/<id>`; `components`.
- `hwork/<id>` Watch workouts (id `w_…`), `health/wdel` tombstones of deleted Watch workouts; `k_…` Karoo-only, `u_…` file activities.
- `health/y_YYYY` daily health values; blob `hday:YYYY-MM-DD` minute values (only for days HAE sent with minute grouping).
- `routes/<id>`, `segarch/all`, `settings/*` (`ftp`, `hrz`, `home`, `layout`, `anpresets`, `anlast`, `actdel` = hidden/deleted activities).

## 6. Decisions already taken (do not undo)
- Strava `segments/explore` is blocked by Strava since 1 Sep 2026 → segments come from routes, activities (`include_all_efforts`), starred segments and segment streams.
- Strava API cannot delete activities or create routes → Strava activities are only *hidden*; Watch/Karoo are really deleted (with tombstone); file ones deleted.
- Upload to Strava: only manual button on Apple Watch rides, needs scope `activity:write` (asked at re-authorisation), warns about duplicates.
- Wikiloc excluded (no API). RideWithGPS via official API with the two RWGPS secrets.
- Health charts: one point per minute is enough; do NOT store per-second data (too big for D1).
- Sparse values (weight, body fat, VO2max) are drawn as connected dots.
- Analisi time estimate adds light gear to rider weight (enduro/e-bike: heavy gear). Bikes: Stumpjumper 16 kg, Cube Litening ~8 kg, Cube Nuroad 9 kg, Wild (e-bike Bosch CX Gen4) 26 kg, Oiz coming 11/12 kg.
- Race plan carbs: he takes max ~50 g every 45 min.
- Duplicates: once he chooses, the unwanted copy is removed and the warning disappears.

- **Never mix sources for one activity (owner's rule, 29/11/2026).** Karoo ride → ALL data (streams AND laps) from the Karoo FIT file on intervals.icu. If the Karoo side lacks something (no FIT / no laps) → take the WHOLE activity from Strava (streams + laps). Never put Strava laps/indices on Karoo data or the other way round.
- **Never guess from his power output** (e.g. finding where an effort ends, or lining up data by watts) unless he asks. Lap times are the truth.

## 7. Known limits / to verify
- "Carica su Strava" was fixed (empty file bug) but not yet confirmed with his real account.
- RideWithGPS was tested only with a fake server.
- Minute-by-minute Health charts exist only for days sent by HAE with minute grouping; older days have daily totals only.
- On wide screens the ☾/☀︎ button is far right (he is fine with it).

## 8. Ideas not done yet (only if he asks)
1. "Crea percorso su Strava" button (just opens the activity on Strava).
2. `/aggiorna` page to deploy from the phone through the Cloudflare API.
3. Compare two activities side by side (map, power, speed).
4. Body Battery like Garmin (5–100 from HRV, stress, sleep, activity).
5. Training Readiness indicator.

## 9. Backups (since 25/11/2026)
- `node backup.mjs` → full copy of the D1 database (tables docs + kv) in `backups/backup-YYYY-MM-DD_HH-MM.sql`, via wrangler (no password).
- `node backup.mjs lista` → list, newest first. Old `.json` backups are restored from the site page `/import` (button «⤒ Importa backup (JSON)» in Bici → Archivio).
- `node backup.mjs ripristina <file|ultimo>` shows what would happen; add `--conferma` to really do it. It first makes a safety backup `prima-del-ripristino-…`. Restore overwrites saved items, keeps newer ones, never restores the Strava login.
- Deploy: `npm run deploy` (wrangler.toml → dist/worker.js, D1 binding DB = contakm, keep_vars).

## Do it yourself first
<!-- Claude 2026-12-16: added at Andrea's request. -->

- Do everything you can with your own access, without asking whether you should. Check what access you really have (Cloudflare connector, GitHub, APIs, tokens) before asking Andrea to tap or run anything.
- Andrea's OK is still needed for: changes, sync, and deploy.
- Just do and report: checking setup and branches, reading build logs, verifying the live version, tags, changelog entries, fixing docs. Where an older rule is stricter about these, this section wins.
- Ask Andrea only for steps that truly need his account or authorization, show why only he can do them, and give the exact taps.
- Secrets rules and the free-plan rule are unchanged.

## Database reads: never scan a growing history (Andrea, 2026-12-16)
- Every query on a table that grows (readings, logs, history) must use an index and read only the rows it needs: a time range or `ORDER BY ... DESC LIMIT`, never the whole history.
- No `COUNT(*)`, `GROUP BY` or `LIKE 'x%'` over such a table on a timer or page load: use an index range, or save the result and update it.
- New or changed query: check it with `EXPLAIN QUERY PLAN` (it must say SEARCH, not SCAN) and say how many rows it reads and how often it runs.
- D1 free limits are per account, shared by all projects: 5 million rows read and 100,000 written per day.
