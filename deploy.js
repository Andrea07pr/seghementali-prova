// Deploy of the TEST COPY seghementali-prova: safety check -> build -> smoke test -> backup -> upload.
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const check = require('./safety-check.js');
check();
const run = cmd => { console.log('> ' + cmd); execSync(cmd, { stdio: 'inherit' }); };
try {
  run('node build.js');
  run('node test/smoke.mjs');
  if (!process.env.CI) run('node backup.mjs');
  run('npx --yes wrangler@4 deploy --name seghementali-prova < /dev/null');
  console.log('\nDEPLOY OK (seghementali-prova only)');
} catch (e) {
  console.log('\nDEPLOY STOPPED: read the message above.');
  process.exit(1);
}
