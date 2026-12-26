// Single verification command: lint, unit + coverage gate, PGlite back-end, Firestore rules.
// Usage: node tests/verify.mjs   (exit code 1 when any step fails; skipped steps do not fail)
// Set VERIFY_RULES=force to run the rules step even if the emulator jar is not cached.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const tests = path.dirname(fileURLToPath(import.meta.url));
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

function hasJava() {
  const r = spawnSync('java', ['-version'], { encoding: 'utf8', shell: process.platform === 'win32' });
  return r.status === 0;
}
function emulatorCached() {
  const dir = path.join(os.homedir(), '.cache', 'firebase', 'emulators');
  try { return fs.readdirSync(dir).some(f => /firestore-emulator.*\.jar$/.test(f)); } catch { return false; }
}

function portBusy(port) {
  return new Promise(resolve => {
    const srv = net.createServer();
    srv.once('error', () => resolve(true));
    srv.listen(port, '127.0.0.1', () => srv.close(() => resolve(false)));
  });
}
let emulatorPort = 8080;
try { emulatorPort = JSON.parse(fs.readFileSync(path.join(tests, '..', 'firebase.json'), 'utf8')).emulators?.firestore?.port ?? 8080; } catch { /* default */ }

const steps = [
  { name: 'lint', script: 'lint' },
  { name: 'unit+coverage', script: 'test:unit:coverage' },
  { name: 'back-pg (PGlite)', script: 'test:backpg' },
  {
    name: 'rules (emulator)', script: 'test:back',
    skip: () => {
      if (!hasJava()) return 'Java not found on PATH';
      if (!emulatorCached() && process.env.VERIFY_RULES !== 'force') return 'Firestore emulator jar not cached (VERIFY_RULES=force to download it)';
      return null;
    },
    skipAsync: async () => ((await portBusy(emulatorPort)) ? `port ${emulatorPort} is busy (another emulator is running)` : null),
  },
];

const logDir = path.join(tests, '.verify-logs');
const rows = [];
for (const s of steps) {
  const why = (s.skip ? s.skip() : null) || (s.skipAsync ? await s.skipAsync() : null);
  if (why) { console.log(`\n== ${s.name}: SKIPPED (${why})`); rows.push({ step: s.name, result: 'SKIP', seconds: 0, note: why }); continue; }
  console.log(`\n== ${s.name}: npm run ${s.script}`);
  const t0 = Date.now();
  // Output is shown and kept: the first failure of a step is never overwritten (O-13), later runs only refresh <step>.log.
  const r = spawnSync(`${npm} run ${s.script}`, { cwd: tests, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, shell: true });
  process.stdout.write(r.stdout || ''); process.stderr.write(r.stderr || '');
  const slug = s.script.replace(/[^a-z0-9]+/gi, '-');
  fs.mkdirSync(logDir, { recursive: true });
  const text = `${r.stdout || ''}\n${r.stderr || ''}`;
  fs.writeFileSync(path.join(logDir, `${slug}.log`), text);
  let note = '';
  if (r.status !== 0) {
    const first = path.join(logDir, `${slug}.first-failure.log`);
    if (!fs.existsSync(first)) fs.writeFileSync(first, text);
    note = `log: tests/.verify-logs/${slug}.first-failure.log`;
  }
  rows.push({ step: s.name, result: r.status === 0 ? 'PASS' : 'FAIL', seconds: Math.round((Date.now() - t0) / 100) / 10, note });
}

console.log('\nVerification summary');
console.table(rows);
if (rows.some(r => r.result === 'FAIL')) { console.error('verify: FAILED'); process.exit(1); }
console.log('verify: OK' + (rows.some(r => r.result === 'SKIP') ? ' (with skipped steps)' : ''));
