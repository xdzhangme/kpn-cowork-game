// Guards the single-file build (npm run build:single): dist-single/index.html must open from
// file:// without a server, so it may not reference any external file or call fetch().
import { readFileSync, statSync } from 'node:fs';

const file = new URL('../dist-single/index.html', import.meta.url);
const html = readFileSync(file, 'utf8');
const problems = [];

// Anything that still points at a relative or absolute file (not data:, http(s):, #, mailto:).
const refs = [...html.matchAll(/\b(?:src|href)=["']([^"']+)["']/g)].map((m) => m[1]);
for (const r of refs) {
  if (/^(data:|https?:|#|mailto:)/.test(r) || r.includes('${')) continue; // template strings inside the bundled JS
  problems.push(`external reference: ${r.slice(0, 80)}`);
}
// url(...) in CSS that is not data: (fonts must be inlined).
for (const m of html.matchAll(/url\((["']?)([^)"']+)\1\)/g)) {
  if (/^(data:|#)/.test(m[2])) continue;
  problems.push(`css url: ${m[2].slice(0, 80)}`);
}
// Runtime data loading.
for (const m of html.matchAll(/\bfetch\(/g)) problems.push(`fetch() call at offset ${m.index}`);
if (/<script[^>]+src=/.test(html)) problems.push('script with src attribute');
if (!/kpn-use-cases|"CON-01"/.test(html)) problems.push('use-case data not embedded');

const size = statSync(file).size;
if (problems.length) {
  console.error(`dist-single/index.html is not self-contained:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log(`OK: dist-single/index.html is self-contained (${(size / 1024 / 1024).toFixed(2)} MB)`);
