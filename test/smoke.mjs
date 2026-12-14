// Quick automatic test (no network): loads dist/worker.js with a fake database and checks login + main page.
import { DatabaseSync } from 'node:sqlite';
const worker = (await import(new URL('../dist/worker.js', import.meta.url).href)).default;
const sq = new DatabaseSync(':memory:');
const stmt = (sql, args = []) => ({ bind: (...a) => stmt(sql, a), first: async () => sq.prepare(sql).get(...args) ?? null,
  all: async () => ({ results: sq.prepare(sql).all(...args) }), run: async () => { sq.prepare(sql).run(...args); return { success: true }; }, _exec() { sq.prepare(sql).run(...args); } });
const DB = { prepare: s => stmt(s), exec: async s => sq.exec(s), batch: async l => { for (const s of l) s._exec(); return []; } };
const env = { DB, APP_PASSWORD: 'prova123' };
const fail = m => { console.error('SMOKE TEST FAILED: ' + m); process.exit(1); };
const base = 'https://seghementali-prova.example.workers.dev';
let r = await worker.fetch(new Request(base + '/login'), env);
if (r.status !== 200 || !(await r.text()).includes('SegheMentali.cc')) fail('/login ' + r.status);
const fd = new FormData(); fd.set('pw', 'prova123');
r = await worker.fetch(new Request(base + '/login', { method: 'POST', body: fd }), env);
const ck = (r.headers.get('set-cookie') || '').split(';')[0];
if (r.status !== 303 || !ck) fail('login POST ' + r.status);
r = await worker.fetch(new Request(base + '/', { headers: { cookie: ck } }), env);
const html = await r.text();
if (r.status !== 200 || !html.includes('<script>')) fail('main page ' + r.status);
r = await worker.fetch(new Request(base + '/api/db/get?path=settings/ftp'), env);
if (r.status !== 401) fail('API without login should be 401, got ' + r.status);
console.log('SMOKE TEST OK (login, main page ' + Math.round(html.length / 1024) + ' KB, API protected)');
