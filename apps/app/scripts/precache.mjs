import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

/** Speech libraries (over 400 KB each) are only used by the voice tools, which need the network anyway. */
const MAX_BYTES = 300 * 1024;

const buildDir = resolve(import.meta.dirname, '..', 'build');
const immutable = join(buildDir, '_app', 'immutable');

const files = readdirSync(immutable, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && /\.(js|css|woff2)$/.test(entry.name))
  .map((entry) => join(entry.parentPath, entry.name))
  .filter((file) => statSync(file).size <= MAX_BYTES)
  .map((file) => ({ path: file.slice(buildDir.length).replaceAll('\\', '/'), bytes: statSync(file).size }))
  .sort((a, b) => a.path.localeCompare(b.path));

const target = join(buildDir, 'sw.js');
const source = readFileSync(target, 'utf8');
// The page changes too when only its inline script does, so it counts for the version.
const version = createHash('sha256')
  .update(source)
  .update(JSON.stringify(files))
  .update(readFileSync(join(buildDir, 'index.html')))
  .digest('hex')
  .slice(0, 12);

const output = source
  .replace("'__VERSION__'", JSON.stringify(version))
  .replace('[/* __PRECACHE__ */]', JSON.stringify(files.map((f) => f.path)));
if (output.includes('__VERSION__') || output.includes('__PRECACHE__') || files.length === 0) {
  console.error('build/sw.js was not filled in: its placeholders or the built files are missing.');
  process.exit(1);
}
writeFileSync(target, output);
console.log(`Offline copy ${version}: ${files.length} files, ${Math.round(files.reduce((n, f) => n + f.bytes, 0) / 1024)} KB.`);
