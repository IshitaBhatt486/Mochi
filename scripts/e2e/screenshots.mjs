// Builds a test copy of dist/ and runs the end-to-end check, writing screenshots to docs/screenshots.
// The test copy adds `<all_urls>` host access so the script can inject the capture overlay without a
// real toolbar click (which grants activeTab). The shipped manifest is never modified.
// usage: npm run build && npm run e2e      (set CHROME_PATH if Chrome is not in the default Windows location)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const dist = path.join(root, 'dist');
const testCopy = path.join(root, '.e2e-extension');
if (!fs.existsSync(path.join(dist, 'manifest.json'))) { console.error('Run `npm run build` first.'); process.exit(1); }
fs.rmSync(testCopy, { recursive: true, force: true });
fs.cpSync(dist, testCopy, { recursive: true });
const manifestPath = path.join(testCopy, 'manifest.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
manifest.host_permissions = ['<all_urls>'];
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
const result = spawnSync(process.execPath, [path.join(root, 'scripts/e2e/run.mjs'), testCopy, path.join(root, 'docs/screenshots')], { stdio: 'inherit' });
fs.rmSync(testCopy, { recursive: true, force: true });
process.exit(result.status ?? 1);
