// Quick syntax check of every .js file (no DB connection needed).
import { execFileSync } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : f.endsWith('.js') ? [join(d, f)] : []));
for (const f of [...walk('src'), ...walk('scripts')]) execFileSync(process.execPath, ['--check', f], { stdio: 'inherit' });
console.log('Syntax OK');
