# Rules for Claude in this project
- Before doing anything, read `LEGGIMI_PER_AI.md` and follow it (also `.clinerules`).
- **Always reply to the owner in English**, even when he writes in Italian. The app's own text stays in Italian.

# MOST IMPORTANT RULE: the owner must NEVER pay a cent
Applies to the R2 bucket `seghementali-rides` (binding `RIDES`) and to any other metered Cloudflare service.

## Free limits (Cloudflare account, shared by ALL sites on it) and our caps
| What | Free per month | App stops at (80%) |
|---|---|---|
| R2 storage | 10 GB | 8 GB |
| R2 Class A (put, list, copy, multipart, create) | 1,000,000 | 800,000 |
| R2 Class B (get, head) | 10,000,000 | 8,000,000 |
| D1 database size (contakm) | 500 MB | never store ride data in D1 |
Caps live in `R2CAP` in `src/worker.js`. Never raise them above 80%.

## How to check how close we are
1. Bucket size and number of objects: `npx wrangler r2 bucket info seghementali-rides`
2. Whole account this month (all buckets, all sites): load `.secrets.local` and query the Cloudflare GraphQL API:
   ```
   . ./.secrets.local; curl -s https://api.cloudflare.com/client/v4/graphql -H "Authorization: Bearer $CF_API_TOKEN" -H 'content-type: application/json' \
   --data '{"query":"{viewer{accounts(filter:{accountTag:\"'$CF_ACCOUNT_ID'\"}){s:r2StorageAdaptiveGroups(limit:1000,filter:{datetime_geq:\"<2 days ago ISO>\"},orderBy:[datetime_DESC]){max{payloadSize metadataSize} dimensions{bucketName datetime}} o:r2OperationsAdaptiveGroups(limit:1000,filter:{datetime_geq:\"<YYYY-MM>-01T00:00:00Z\"}){sum{requests} dimensions{actionType}}}}}"}'
   ```
   Storage = latest payloadSize+metadataSize per bucket, summed. Get*/Head* = Class B, Delete* = free, everything else = Class A.
3. In the app: Bici → Archivio shows GB used, writes and reads this month (`/api/dlall` → `r2`).
Never print the token value.

## Rules for code
- Every read/write/list of `env.RIDES` must go through `r2Gate()` (it uses the higher of our counters `kv r2use`/`dlidx` and the account-wide numbers from `r2Acct()`) and must update the counters. Never call `env.RIDES` directly without it.
- Before adding ANY new thing that puts data in the bucket (or reads it in bulk): estimate its size and number of operations per month, run the checks above, and tell the owner the numbers. It must stay far below the caps even in the worst case. If it could come even close, do not build it: tell the owner.
- Never enable paid plans or paid features. If unsure, stop and ask.

# Ride data rules (owner, 29/11/2026)
- Never mix Strava and Karoo data in one activity. Karoo ride = everything (streams + laps) from the Karoo FIT file; if something is missing there, take the whole activity from Strava.
- Never infer anything from his power output (effort ends, alignment by watts) unless he asks. Use lap times.

# Graph rules (owner, 30/11/2026)
Every graph in the app (new or changed) must:
- Show the values under the cursor when you move the mouse over it or drag a finger on it (vertical line + label), and move the cursor on the map when the activity has one.
- Exception (owner, 05/12/2026): Parametri vitali in Giorno and Settimana has no cursor/fixed point (values are already written).
- Support the fixed point: one tap/click places it (also shown on the map), it stays there until a double tap/double click on the graph or the "Reset punto" button, and it can be dragged with mouse or finger. Tapping elsewhere must NOT move or remove it.

# Period filter rule (owner, 03/12/2026)
Every period selector in the app (existing or new) must: open the custom period popup (Dal/Al) when its title is tapped (`cpTitle`/`cpOpen`/`cpApply` in `src/js/06-BSUBT.js`), pre-filled with the same length as the shown period, counting back from today if today is inside it, else from its last day; have ‹ › arrows that move the custom period back/forth by its own length (`cpShift`); keep it until another period button (G S M A etc., Oggi) is pressed or the app is closed (memory only, never saved).
- This applies everywhere, Salute included (main page `cpTitle('h')` = length of the 7/30/90 gg / 1 anno buttons; tile pages `cpTitle('hm')` = length of the shown view), and to every NEW range selector created from now on: always use `cpTitle`/`cpOpen`/`cpShift`, never a separate date picker.

# Page width rule (owner, 03/12/2026)
Every page (existing or new) must use the whole screen width on desktop: no `max-width` caps on `.wrap` or on page containers (e.g. `.pma`). Never add a fixed max-width to a page.

# Ride count rule (owner, 03/12/2026)
In the per-town ride count, all activities of the same day count as one (`ctDays` in `src/js/04v-conteggi.js`). This does NOT apply to the counts per segment, climb, descent or route.

# Salute tiles rule (owner, 05/12/2026)
- A new tile on the Salute page must have the same size, style and colours as the others. Never resize or recolour existing tiles. Tile colours come from the position in `.hgrid` (nth-child): add new tiles at the END of a grid so the others keep their colours. No `wide` tiles.
- Every page opened from a Salute tile must have the same structure as the Sonno page (`viewHealthMetric` in `src/js/16-hHover.js`): views Giorno · Settimana · Mese · Anno · 2 anni · 5 anni · Tutto · Confronta anni, the ‹ title › Oggi bar, and the comparisons ("rispetto all’anno prima (allo stesso giorno)" etc.). Special pages plug in through `HMX[key]` (title, color, wait, day, period, compare).
- Today's value is shown in every view, periods included (owner, 07/12/2026): a week/month in progress shows the days so far, the rest empty.

# TEST COPY NOTE
- This folder is the TEST COPY seghementali-prova (see LEGGIMI_PROVA.md). All wrangler commands here use D1 seghementali-prova and worker seghementali-prova, never contakm / manutenzionebici.
