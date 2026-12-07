// Builds a fresh review directory; never publishes or includes Git history.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
const repo = fileURLToPath(new URL('../', import.meta.url));
const web = path.join(repo, 'apps/web');
const target = path.join(repo, '.local', 'opensource-review-' + new Date().toISOString().replace(/[:.]/g, '-'));
fs.mkdirSync(target, {recursive: true});
function copy(from, to = from) {fs.cpSync(path.join(web, from), path.join(target, to), {recursive: true});}
for (const file of ['src', 'tests', 'e2e-local', 'index.html', 'vite.config.ts', 'tsconfig.json', 'playwright.config.ts', 'playwright.local.config.ts', 'package.json', 'package-lock.json']) copy(file);
for (const file of ['chatgpt-auth.mjs', 'login-complete.mjs', 'model-api.mjs', 'response-stream.mjs', 'local-runtime.mjs']) copy('server/' + file);
for (const file of ['chatgpt-demo.mjs', 'release.mjs', 'build-pwa.mjs']) copy('scripts/' + file);
for (const file of ['samples', 'samples.json', 'icons', 'icon.svg', 'manifest.webmanifest']) copy('public/' + file);
for (const file of ['README.md', 'LICENSE']) fs.copyFileSync(path.join(repo, 'opensource', file), path.join(target, file));
fs.writeFileSync(path.join(target, '.gitignore'), 'node_modules/\ndist/\n.local/\n.env*\n*.tsbuildinfo\ntest-results/\nplaywright-report/\npublic/cad/\n');
const pkg = JSON.parse(fs.readFileSync(path.join(target, 'package.json')));
pkg.name = 'ideation-studio-local';pkg.license = 'MIT';
pkg.scripts.build = pkg.scripts['build:local'];
fs.writeFileSync(path.join(target, 'package.json'), JSON.stringify(pkg, null, 2) + '\n');
const lock = JSON.parse(fs.readFileSync(path.join(target, 'package-lock.json')));
lock.name = pkg.name;lock.packages[''].name = pkg.name;lock.packages[''].license = 'MIT';
fs.writeFileSync(path.join(target, 'package-lock.json'), JSON.stringify(lock, null, 2) + '\n');
const entries = [];
function walk(dir) {
  for (const item of fs.readdirSync(dir, {withFileTypes: true})) {
    const file = path.join(dir, item.name);
    if (item.isDirectory()) walk(file);
    else {
      const bytes = fs.readFileSync(file);
      if (/sk-[A-Za-z0-9_-]{20,}|-----BEGIN (?:RSA |EC )?PRIVATE KEY-----/.test(bytes.toString('utf8'))) throw Error('Potential secret detected; candidate must not be published.');
      entries.push({path: path.relative(target, file).replaceAll('\\', '/'), bytes: bytes.length, sha256: crypto.createHash('sha256').update(bytes).digest('hex')});
    }
  }
}
walk(target);
fs.writeFileSync(path.join(target, 'SOURCE_MANIFEST.json'), JSON.stringify({status: 'REVIEW_ONLY_NOT_PUBLISHED', files: entries}, null, 2));
console.log(JSON.stringify({candidate: target, files: entries.length, secretPatternMatches: 0, published: false}));
