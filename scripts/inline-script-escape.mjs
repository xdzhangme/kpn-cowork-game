// Shared by vite.config.js (single build) and scripts/check-single.mjs.
//
// A self-contained HTML file must not contain structural HTML tags inside inline <script> text.
// Hosting sites that post-process uploads with plain string insertion (a <base> after <head>, their
// own scripts before the first </head> / </body>) would otherwise land inside our bundle, and their
// injected </script> truncates it. Inside JavaScript such sequences can only appear in strings,
// template literals, regex literals or comments, where "\x3C" decodes to "<", so escaping is safe.

// "<" that starts a structural tag (opening or closing) or an HTML comment.
export const STRUCTURAL_TAG_RE = /<(?=\/?(?:script|head|body|html|style)\b|!--)/gi;

// Inline script blocks (opener, text, closer). The text never contains a real "</script>", so the
// non-greedy match ends at the script's own closing tag.
const INLINE_SCRIPT_RE = /(<script\b[^>]*>)([\s\S]*?)(<\/script>)/gi;

export function escapeInlineScripts(html) {
  return html.replace(INLINE_SCRIPT_RE, (_m, open, text, close) => open + text.replace(STRUCTURAL_TAG_RE, '\\x3C') + close);
}

// Returns a list of human-readable problems; empty when the invariant holds.
export function findStructuralTagProblems(html) {
  const problems = [];
  const count = (re) => (html.match(re) || []).length;
  for (const [label, re] of [
    ['<head>', /<head\b/gi],
    ['</head>', /<\/head\s*>/gi],
    ['<body>', /<body\b/gi],
    ['</body>', /<\/body\s*>/gi],
    ['</html>', /<\/html\s*>/gi],
  ]) {
    const n = count(re);
    if (n !== 1) problems.push(`expected exactly one ${label}, found ${n}`);
  }
  let i = 0;
  for (const m of html.matchAll(INLINE_SCRIPT_RE)) {
    i++;
    const text = m[2];
    const hits = [...text.matchAll(new RegExp(STRUCTURAL_TAG_RE.source, 'gi'))];
    for (const h of hits.slice(0, 5)) {
      const at = (m.index ?? 0) + m[1].length + (h.index ?? 0);
      problems.push(`inline script #${i}: structural tag "${text.slice(h.index, h.index + 12)}" at offset ${at}`);
    }
    if (hits.length > 5) problems.push(`inline script #${i}: ${hits.length - 5} more structural tag(s)`);
  }
  return problems;
}
