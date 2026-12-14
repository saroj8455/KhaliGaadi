// Verifies every translation key used in the app exists in both en.ts and hi.ts.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const keysOf = (file) => new Set([...readFileSync(file, 'utf8').matchAll(/'([a-zA-Z0-9.\-]+)':/g)].map((m) => m[1]));
const en = keysOf('src/app/core/i18n/en.ts');
const hi = keysOf('src/app/core/i18n/hi.ts');
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : f.endsWith('.ts') || f.endsWith('.html') ? [join(d, f)] : []));
const used = new Set();
const prefixes = new Set();
for (const f of walk('src/app')) {
  const s = readFileSync(f, 'utf8');
  for (const m of s.matchAll(/'([a-z][a-zA-Z]+\.[a-zA-Z0-9.\-]+)'\s*\|\s*t\b/g)) used.add(m[1]);
  for (const m of s.matchAll(/(?:i18n\.t|\.t)\('([a-z][a-zA-Z]+\.[a-zA-Z0-9.\-]+)'/g)) used.add(m[1]);
  for (const m of s.matchAll(/notify\.success\('([a-z][a-zA-Z]+\.[a-zA-Z0-9.\-]+)'/g)) used.add(m[1]);
  for (const m of s.matchAll(/'([a-z][a-zA-Z]+\.)'\s*\+/g)) prefixes.add(m[1]);
}
const missing = [...used].filter((k) => !en.has(k) || !hi.has(k));
const onlyEn = [...en].filter((k) => !hi.has(k));
const onlyHi = [...hi].filter((k) => !en.has(k));
console.log(`keys: en=${en.size} hi=${hi.size} used=${used.size} dynamic prefixes=${[...prefixes].join(' ')}`);
if (missing.length || onlyEn.length || onlyHi.length) {
  console.log({ missing, onlyEn, onlyHi });
  process.exit(1);
}
console.log('i18n OK');
