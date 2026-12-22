// Builds dist-page/: the game for web hosts that only serve well-known file types. Each fighter becomes one JSON file.
import { execSync } from 'node:child_process'; import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'; import { dirname, resolve } from 'node:path'; import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..'), dir = root + '/dist-page/assets/fighters/', b64 = (f) => readFileSync(dir + f).toString('base64');
execSync('npx vite build --outDir dist-page --emptyOutDir', { cwd: root, stdio: 'inherit', env: { ...process.env, VITE_PACKED: '1' } });
for (const f of readdirSync(dir).filter((n) => n.endsWith('.bin'))) {
  const id = f.slice(0, -4), late = id + '_late.webp', d = { meta: JSON.parse(readFileSync(dir + id + '.json', 'utf8')), bin: b64(f), tex: b64(id + '.webp') }; if (existsSync(dir + late)) d.late = b64(late);
  writeFileSync(dir + id + '.json', JSON.stringify(d)); for (const x of [f, id + '.webp', late]) rmSync(dir + x, { force: true });
}
console.log('dist-page is ready');
