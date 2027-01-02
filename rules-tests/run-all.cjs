// Runs each rules test file; on failure emits a GitHub Actions ::error::
// annotation with the tail of the output so the failing assertion is
// visible without admin log access.
const { spawnSync } = require('node:child_process');
const files = [
  'attachment-validation.test.cjs',
  'proton-links.test.cjs',
  'service-cost-requests.test.cjs',
  'manager-patient-records.test.cjs',
  'focused.test.cjs',
  'rules.test.cjs',
];
for (const file of files) {
  console.log(`\n=== ${file} ===`);
  const r = spawnSync(process.execPath, [file], { encoding: 'utf8' });
  process.stdout.write(r.stdout || '');
  process.stderr.write(r.stderr || '');
  if (r.status !== 0) {
    const tail = `${r.stdout || ''}\n${r.stderr || ''}`.trim().slice(-1200)
      .replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
    console.log(`::error title=${file} failed::${tail}`);
    process.exit(r.status || 1);
  }
}
console.log('\nALL RULES TEST FILES PASSED');
