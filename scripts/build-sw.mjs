// Writes dist/sw.js: scripts/sw.template.js with the list of files this build is made of.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const KEEP = /\.(js|ttf|svg|png|ico|webmanifest)$/;
// Pictures for the router's own error and header screens, which Sabza doesn't use.
const SKIP = /^(sw\.js$|assets\/node_modules\/expo-router\/)/;

const files = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => `${entry.parentPath}/${entry.name}`.replaceAll('\\', '/').replace('dist/', ''))
  .filter((path) => KEEP.test(path) && !SKIP.test(path))
  .sort();
const template = readFileSync('scripts/sw.template.js', 'utf8');
const hash = createHash('sha256').update(template);
for (const path of ['index.html', ...files]) hash.update(path).update(readFileSync(`dist/${path}`));

const list = JSON.stringify(['/', ...files.map((path) => `/${path}`)], null, 2);
writeFileSync(
  'dist/sw.js',
  template
    .replace("'__VERSION__'", () => `'${hash.digest('hex').slice(0, 16)}'`)
    .replace('__FILES__', () => list),
);
console.log(`dist/sw.js keeps ${files.length + 1} files for use without a connection`);
