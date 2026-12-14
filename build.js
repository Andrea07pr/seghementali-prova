// build.js — joins the pieces in src/ into the files you deploy.
// Run it with:  node build.js
// Output:
//   dist/seghementali.html  the whole app page (style + script put back together)
//   dist/worker.js          the file you paste into Cloudflare (Edit code → Deploy)
// It does NOT change anything in src/. It stops with an error if something is wrong.

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const SRC = path.join(__dirname, 'src');
const DIST = path.join(__dirname, 'dist');
const read = f => fs.readFileSync(path.join(SRC, f), 'utf8');

// 1. Put the page back together: app.html + style.css + all src/js/*.js in file-name order.
const pieces = fs.readdirSync(path.join(SRC, 'js')).filter(f => f.endsWith('.js')).sort();
// The power meter analysis (src/pma/) is a stand-alone module: its JS goes first, its CSS after the app's.
const pmaJs = fs.existsSync(path.join(SRC, 'pma', 'pma.js')) ? read(path.join('pma', 'pma.js')) + '\n' : '';
const pmaCss = fs.existsSync(path.join(SRC, 'pma', 'pma.css')) ? '\n' + read(path.join('pma', 'pma.css')) : '';
const script = pmaJs + pieces.map(f => read(path.join('js', f))).join('');
let app = read('app.html');
if (!app.includes('@@STYLE@@') || !app.includes('@@SCRIPT@@')) throw new Error('src/app.html must contain @@STYLE@@ and @@SCRIPT@@');
app = app.replace('@@STYLE@@', () => read('style.css') + pmaCss).replace('@@SCRIPT@@', () => script);

// 2. Check the app script for syntax errors (the script is only checked, not run).
try { new vm.Script(script, { filename: 'app-script.js' }); }
catch (e) { console.error('SYNTAX ERROR in the app script (src/js/*.js):\n' + e.message); process.exit(1); }

// 3. Make the Cloudflare version of the page: a few messages that talk about claude.ai are
//    replaced, and src/shim.js (which talks to the Worker) is inserted before the app script.
const replace = [
  ["'Il collegamento a Strava funziona solo aprendo questa pagina su claude.ai o nell’app Claude, con il tuo account.'", "'Collegamento a Strava non disponibile: ricarica la pagina.'"],
  ["'Strava non risulta collegato. Aggiungilo in claude.ai → Impostazioni → Connettori, poi ricarica la pagina.'", "'Strava non risulta collegato: tocca «Collega Strava» in alto.'"],
  ["'Il collegamento a Strava è scaduto. Ricollegalo in claude.ai → Impostazioni → Connettori.'", "'Il collegamento a Strava è scaduto: tocca «Collega Strava» in alto.'"],
  ["'Hai più di un connettore Strava: scegli quale usare quando claude.ai te lo chiede, poi ricarica.'", "'Errore di collegamento a Strava: ricarica la pagina.'"],
  ['apri la pagina su claude.ai con il tuo account.', 'ricarica la pagina e controlla la connessione.'],
];
let page = app;
for (const [a, b] of replace) {
  if (!page.includes(a)) throw new Error('Text not found (was it edited?): ' + a.slice(0, 60));
  page = page.split(a).join(b);
}
if (page.includes('claude.ai')) throw new Error('The page still mentions claude.ai');
const shim = read('shim.js');
try { new vm.Script(shim, { filename: 'shim.js' }); }
catch (e) { console.error('SYNTAX ERROR in src/shim.js:\n' + e.message); process.exit(1); }
const at = page.indexOf('<script>');
page = page.slice(0, at) + '<script>\n' + shim + '\n</script>\n' + page.slice(at);

// 4. Put the page inside the Worker (src/worker.js has the placeholder __HTML__).
const tpl = read('worker.js');
if (!tpl.includes('__HTML__')) throw new Error('src/worker.js must contain __HTML__');
let worker = tpl.replace('__HTML__', () => JSON.stringify(page));
// icona del sito di prova (laboratorio): usata dal Worker solo sulla porta 8787 (server di prova)
worker = worker.replace("'__LABSVG__'", () => JSON.stringify(fs.readFileSync(path.join(__dirname, 'test', 'lab-icon.svg'), 'utf8')))
  .replace("'__LABPNG__'", () => JSON.stringify(fs.readFileSync(path.join(__dirname, 'test', 'lab-icon.png')).toString('base64')));

// 5. Check the Worker for syntax errors with Node itself.
fs.mkdirSync(DIST, { recursive: true });
fs.writeFileSync(path.join(DIST, 'seghementali.html'), app);
fs.writeFileSync(path.join(DIST, 'worker.js'), worker);
const check = require('child_process').spawnSync(process.execPath, ['--check', path.join(DIST, 'worker.js')], { encoding: 'utf8' });
if (check.status !== 0) { console.error('SYNTAX ERROR in dist/worker.js:\n' + check.stderr); process.exit(1); }

const v = fs.existsSync(path.join(__dirname, 'VERSIONE.txt')) ? fs.readFileSync(path.join(__dirname, 'VERSIONE.txt'), 'utf8').split('\n')[0] : '';
console.log(`OK — ${pieces.length} pieces joined. dist/worker.js ${(worker.length / 1024).toFixed(0)} KB. ${v}`);
