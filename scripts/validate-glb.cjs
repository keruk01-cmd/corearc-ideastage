// Optional independent Khronos validator: npm install --prefix .local/glb-validation gltf-validator
const fs = require('node:fs');
const path = require('node:path');
const validator = require('../.local/glb-validation/node_modules/gltf-validator');
const root = path.resolve(__dirname, '..');
(async () => {
  const report = JSON.parse(fs.readFileSync(path.join(root, 'docs/TEST_REPORTS/phase00-fixtures.json'), 'utf8'));
  const rows = [];
  for (const fixture of report.fixtures.filter(x => x.status === 'PASS')) {
    const file = path.join(root, fixture.path, 'model.glb');
    const result = await validator.validateBytes(new Uint8Array(fs.readFileSync(file)), {uri: 'model.glb'});
    rows.push({fixture: fixture.fixture, validatorVersion: result.validatorVersion, issues: result.issues});
  }
  fs.writeFileSync(path.join(root, 'docs/TEST_REPORTS/glb-validator.json'), JSON.stringify(rows, null, 2) + '\n');
  console.log(JSON.stringify(rows, null, 2));
  if (rows.some(x => x.issues.numErrors > 0)) process.exitCode = 1;
})().catch(() => { console.error('GLB validation failed'); process.exitCode = 1; });
