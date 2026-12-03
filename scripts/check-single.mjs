// Guards the single-file build (npm run build:single): dist-single/index.html must open from
// file:// without a server, so it may not reference any external file or call fetch().
import { readFileSync, statSync } from 'node:fs';
import { findStructuralTagProblems } from './inline-script-escape.mjs';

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
// The KPN logo is inline <svg> markup (scripts/kpn-logo-inline.mjs): no remote host, no <img>
// whose src is not inline, no leftover placeholder. Inline markup also survives a strict CSP
// (img-src without data:) and <base href> rewriting by hosting sites.
if (html.includes('static.kpn.com')) problems.push('reference to static.kpn.com (logo must be inline)');
if (html.includes('KPN_LOGO_SVG')) problems.push('logo placeholder not substituted');
for (const m of html.matchAll(/<img\b[^>]*>/g)) {
  const src = m[0].match(/\bsrc=["']([^"']*)["']/)?.[1] ?? '';
  if (!/^data:/.test(src)) problems.push(`<img> without inline src: ${m[0].slice(0, 80)}`);
}
const logoSvgs = (html.match(/<svg[^>]*aria-label="KPN"[^>]*>/g) || []).length;
if (logoSvgs < 2) problems.push(`expected inline logo <svg> in intro and header, found ${logoSvgs}`);
// Structural tags must appear exactly once and never inside inline script text, otherwise hosts
// that insert their own markup before the first </head> / </body> break the bundle (VibeHub).
problems.push(...findStructuralTagProblems(html));

const size = statSync(file).size;
if (problems.length) {
  console.error(`dist-single/index.html is not self-contained:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
const tagCounts = [['<head', /<head\b/g], ['</head>', /<\/head>/g], ['<body', /<body\b/g], ['</body>', /<\/body>/g], ['</html>', /<\/html>/g]]
  .map(([label, re]) => `${label} x${(html.match(re) || []).length}`).join(', ');
console.log(`OK: dist-single/index.html is self-contained (${(size / 1024 / 1024).toFixed(2)} MB); structural tags ${tagCounts}; no structural tags inside inline scripts`);
