// SAFETY: this copy may only ever deploy/touch the test worker seghementali-prova.
const fs = require('fs');
const path = require('path');
module.exports = function check() {
  const toml = fs.readFileSync(path.join(__dirname, 'wrangler.toml'), 'utf8').split('\n').filter(l => !l.trim().startsWith('#')).join('\n');
  const bad = ['manutenzionebici', 'contakm', 'a149719b-3194-4e10-a810-6fe99242cdbf', '"seghementali-rides"', 'routes', 'route =', 'custom_domain', 'seghementali.cc'];
  const hit = bad.filter(b => toml.toLowerCase().includes(b.toLowerCase()));
  if (!/^name = "seghementali-prova"$/m.test(toml) || hit.length) {
    console.log('STOPPED: wrangler.toml does not point only to the test worker seghementali-prova. Found: ' + hit.join(', '));
    process.exit(1);
  }
  console.log('Safety check OK: only seghementali-prova');
};
if (require.main === module) module.exports();
