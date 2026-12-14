/* SOLO LETTURA del database vero (D1 contakm), solo la tabella dei documenti.
   node leggi-db.mjs lista [inizio]     elenco dei documenti (percorso e grandezza)
   node leggi-db.mjs leggi <percorso>   stampa un documento
   Non accetta SQL: le uniche richieste possibili sono le due SELECT scritte qui sotto.
   La tabella kv (accesso Strava) e rawin non vengono mai toccate. */
import { execFileSync } from 'node:child_process';

const [cmd, arg = '', ...extra] = process.argv.slice(2);
const stop = m => { console.error(m); process.exit(1); };
if (extra.length || !/^[A-Za-z0-9_:.\/-]{0,200}$/.test(arg)) stop('Argomento non valido.');

let sql;
if (cmd === 'lista') sql = `SELECT path, length(data) AS byte FROM docs WHERE substr(path,1,${arg.length})='${arg}' ORDER BY path LIMIT 500`;
else if (cmd === 'leggi' && arg) sql = `SELECT data FROM docs WHERE path='${arg}'`;
else stop('Uso: node leggi-db.mjs lista [inizio]  |  node leggi-db.mjs leggi <percorso>');

const out = execFileSync('npx', ['wrangler', 'd1', 'execute', 'seghementali-prova', '--remote', '--json', '--command', sql],
  { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'inherit'] });
const rows = JSON.parse(out.slice(out.indexOf('[')))[0]?.results || [];

if (cmd === 'lista') for (const r of rows) console.log(`${r.path}\t${r.byte}`);
else if (!rows.length) stop('Documento non trovato.');
else console.log(rows[0].data);
