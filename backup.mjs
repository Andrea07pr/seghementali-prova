// backup.mjs — backup, list and restore of ALL the app data (activities, bikes, components,
// health day by day AND minute by minute, Watch workouts, routes, segments, settings, uploaded files).
// It uses wrangler (already logged in) to copy the Cloudflare D1 database "contakm".
//
//   node backup.mjs                      make a new backup  → backups/backup-YYYY-MM-DD_HH-MM.sql
//   node backup.mjs lista                show the backups (newest first)
//   node backup.mjs ripristina ultimo    show what would be restored (changes nothing)
//   node backup.mjs ripristina <file> --conferma
//                                        restore it (first it makes a safety backup of the current data)
//
// Restore = every saved item goes back as it was in the backup; things created AFTER the backup stay.
// The Strava login is never restored (an old one would stop working): if needed press «Collega Strava».

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const DB = 'seghementali-prova'; // TEST COPY: never the original contakm
const DIR = 'backups';
const TABLES = ['docs', 'kv'];                 // rawin (queue of data still arriving) is not needed
const wrangler = args => execFileSync('npx', ['--yes', 'wrangler', ...args], { stdio: 'inherit' });
const stamp = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}`; };
const mb = f => (fs.statSync(f).size / 1024 / 1024).toFixed(1) + ' MB';
const list = () => fs.existsSync(DIR) ? fs.readdirSync(DIR).filter(f => /\.(sql|json)$/.test(f)).sort((a, b) => fs.statSync(path.join(DIR, b)).mtimeMs - fs.statSync(path.join(DIR, a)).mtimeMs) : [];

function makeBackup(name) {
  fs.mkdirSync(DIR, { recursive: true });
  const out = path.join(DIR, `${name || 'backup'}-${stamp()}.sql`);
  const parts = [];
  for (const t of TABLES) {
    const tmp = `${out}.${t}.part`;
    wrangler(['d1', 'export', DB, '--remote', '--no-schema', '--table', t, '--output', tmp, '-y']);
    parts.push(fs.readFileSync(tmp, 'utf8')); fs.unlinkSync(tmp);
  }
  fs.writeFileSync(out, parts.join('\n'));
  const rows = (parts.join('\n').match(/^INSERT INTO "(docs|kv)" \(/gm) || []).length;
  if (!rows) throw new Error('The backup is empty: something went wrong, do NOT trust it.');
  console.log(`\nBackup saved: ${out}  (${mb(out)}, ${rows} items)`);
  return out;
}


// Only the newest KEEP .sql backups stay on this computer; older ones are deleted.
const KEEP = 10;
function prune() {
  const old = list().filter(f => f.endsWith('.sql') && !f.startsWith('.')).slice(KEEP);
  for (const f of old) fs.unlinkSync(path.join(DIR, f));
  if (old.length) console.log(`Deleted ${old.length} old backups (keeping the newest ${KEEP}).`);
}

// Cloudflare refuses a single SQL command longer than ~100 KB. A big item (minute-by-minute health,
// uploaded files) is written in pieces: first INSERT with the first piece, then UPDATE ... || piece.
const COLS = { docs: ['path', 'data', 'updated'], kv: ['k', 'v'] };
const LIMIT = 90000, PIECE = 25000;
const sqlStr = v => "'" + v.replace(/'/g, "''") + "'";
function parseValues(st) {                 // reads ('a','b',123,NULL) after VALUES
  const i = st.search(/VALUES\s*\(/i); if (i < 0) return null;
  let j = st.indexOf('(', i) + 1; const vals = [];
  while (j < st.length) {
    while (/\s|,/.test(st[j])) j++;
    if (st[j] === ')') break;
    if (st[j] === "'") { let v = ''; j++; for (;;) { if (st[j] === "'") { if (st[j + 1] === "'") { v += "'"; j += 2; continue; } j++; break; } v += st[j++]; } vals.push({ s: v }); }
    else { let k = j; while (j < st.length && !/[,)\s]/.test(st[j])) j++; vals.push({ raw: st.slice(k, j) }); }
  }
  return vals;
}
function splitBig(table, st) {
  if (Buffer.byteLength(st) < LIMIT) return [st.replace(/^INSERT\s+INTO/i, 'INSERT OR REPLACE INTO')];
  const colsM = st.match(/^INSERT\s+INTO\s+"?\w+"?\s*\(([^)]*)\)\s*VALUES/i);
  const cols = colsM ? colsM[1].split(',').map(c => c.trim().replace(/"/g, '')) : COLS[table];
  const vals = parseValues(st);
  if (!vals || vals.length !== cols.length) throw new Error('Cannot read a big item in the backup (' + table + ').');
  const lit = v => v.s != null ? sqlStr(v.s) : v.raw;
  const key = `"${cols[0]}" = ${lit(vals[0])}`;
  const bigIdx = vals.findIndex(v => v.s != null && v.s.length > PIECE);
  const big = vals[bigIdx].s, pieces = [];
  for (let k = 0; k < big.length;) {      // do not cut an emoji in half
    let e = Math.min(big.length, k + PIECE); const c = big.charCodeAt(e - 1);
    if (e < big.length && c >= 0xD800 && c <= 0xDBFF) e--;
    pieces.push(big.slice(k, e)); k = e;
  }
  const first = vals.map((v, i) => i === bigIdx ? sqlStr(pieces[0]) : lit(v));
  const out = [`INSERT OR REPLACE INTO "${table}" (${cols.map(c => `"${c}"`).join(',')}) VALUES(${first.join(',')});`];
  for (const p of pieces.slice(1)) out.push(`UPDATE "${table}" SET "${cols[bigIdx]}" = "${cols[bigIdx]}" || ${sqlStr(p)} WHERE ${key};`);
  return out;
}

function restore(which, confirmed) {
  const all = list().filter(f => f.endsWith('.sql') && !f.startsWith('.'));
  const file = which === 'ultimo' ? all[0] : which && path.basename(which);
  if (!file || !fs.existsSync(path.join(DIR, file))) {
    console.error('Backup not found. Use:  node backup.mjs lista'); process.exit(1);
  }
  const src = fs.readFileSync(path.join(DIR, file), 'utf8');
  // split the file into SQL statements (a ';' inside a text value does not count)
  const stmts = []; let cur = '', q = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]; cur += ch;
    if (ch === "'") { if (q && src[i + 1] === "'") { cur += src[++i]; continue; } q = !q; }
    else if (ch === ';' && !q) { stmts.push(cur.trim()); cur = ''; }
  }
  if (cur.trim()) stmts.push(cur.trim());
  // keep only the data of the tables docs and kv (no CREATE TABLE, no queue, no system tables)
  const re = /^INSERT\s+INTO\s+"?(docs|kv)"?\s*(\(|VALUES)/i;
  let n = 0, skipped = 0; const count = { docs: 0, kv: 0 };
  const outLines = [];
  for (const st of stmts) {
    const m = st.match(re); if (!m) continue;
    if (m[1].toLowerCase() === 'kv' && /VALUES\s*\(\s*'strava'/i.test(st)) { skipped++; continue; }
    count[m[1].toLowerCase()]++; n++;
    outLines.push(...splitBig(m[1].toLowerCase(), st));
  }
  if (!n) { console.error('This file has no app data to restore.'); process.exit(1); }
  console.log(`Backup: ${file} (${mb(path.join(DIR, file))}) — ${n} items to restore (docs ${count.docs}, kv ${count.kv})${skipped ? ', Strava login skipped' : ''}.`);
  if (!confirmed) {
    console.log(`\nNothing changed. To really restore it run:\n  node backup.mjs ripristina ${file} --conferma`);
    return;
  }
  console.log('\n1/2 Safety backup of the current data, before restoring…');
  makeBackup('prima-del-ripristino');
  const tmp = path.join(DIR, '.ripristino.sql');
  fs.writeFileSync(tmp, outLines.join('\n'));
  console.log('\n2/2 Restoring…');
  try { wrangler(['d1', 'execute', DB, '--remote', '--file', tmp, '-y']); }
  finally { fs.unlinkSync(tmp); }
  console.log(`\nRestored ${file}. Reload the app (Ctrl+Shift+R).`);
}

const [cmd, arg, flag] = process.argv.slice(2);
try {
  if (!cmd || cmd === 'backup') { makeBackup(); prune(); }
  else if (cmd === 'lista' || cmd === 'list') {
    const L = list();
    if (!L.length) console.log('No backups yet. Make one with:  node backup.mjs');
    L.forEach((f, i) => console.log(`${String(i + 1).padStart(2)}. ${f}  (${mb(path.join(DIR, f))})`));
    if (L.some(f => f.endsWith('.json'))) console.log('\n.json files are old backups: restore them from the site page /import.');
  }
  else if (cmd === 'ripristina' || cmd === 'restore') restore(arg, flag === '--conferma');
  else { console.log('Use: node backup.mjs | node backup.mjs lista | node backup.mjs ripristina <file|ultimo> [--conferma]'); process.exit(1); }
} catch (e) { console.error('\nERROR: ' + e.message); process.exit(1); }
