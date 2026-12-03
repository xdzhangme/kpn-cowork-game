// Build-time logo inlining. The official KPN logo file (public/kpn-logo.svg) is turned into a
// compact inline <svg> element and substituted for every <!--KPN_LOGO_SVG ...--> placeholder in
// index.html and in the story page (src/content/kpn-story-experience.html, imported ?raw).
// Inline markup renders in every mode - dev, GitHub Pages, single file on file://, sandboxed
// srcdoc, hosts that rewrite the upload or forbid data:/remote images via CSP - and needs no
// JavaScript, network or <img> at all.
import { readFileSync } from 'node:fs';

export const LOGO_PLACEHOLDER_RE = /<!--KPN_LOGO_SVG(?:\s+([^>]*?))?\s*-->/g;

const COLOUR = '#00C300';

/** Reads the SVG file and reduces it to a bare <svg viewBox …><g>…</g></svg> with explicit fills. */
export function loadLogoSvg(file) {
  const raw = readFileSync(file, 'utf8');
  const viewBox = raw.match(/viewBox="([^"]+)"/)?.[1];
  if (!viewBox) throw new Error(`${file}: viewBox missing`);
  const fills = {};
  for (const m of raw.matchAll(/\.([\w-]+)\s*\{\s*fill:\s*(#[0-9a-fA-F]{3,8}|[a-z]+)\s*;?\s*\}/g)) fills[m[1]] = m[2];
  let body = raw.slice(raw.indexOf('>', raw.indexOf('<svg')) + 1, raw.lastIndexOf('</svg>'));
  body = body
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<style[\s\S]*?<\/style>/g, '')
    .replace(/\sclass="([\w-]+)"/g, (_, c) => ` fill="${fills[c] || COLOUR}"`)
    .replace(/\s+id="[^"]*"/g, '')
    .replace(/\s*\n\s*/g, ' ')
    .replace(/>\s+</g, '><')
    .trim();
  if (/<(script|foreignObject|image|use)\b/i.test(body)) throw new Error(`${file}: unexpected element in logo SVG`);
  return { viewBox, body };
}

/**
 * Returns the inline <svg> markup. Placeholder attributes (e.g. `class="logo" id="logo"`) are
 * copied onto the <svg>; width/height default to the viewBox size so CSS `height: Npx; width: auto`
 * keeps the aspect ratio exactly as with the former <img>.
 */
export function renderLogoSvg({ viewBox, body }, attrs = '', label = 'KPN') {
  const [, , w, h] = viewBox.split(/\s+/).map(Number);
  const extra = attrs.trim() ? ` ${attrs.trim()}` : '';
  const size = /\bwidth=/.test(extra) ? '' : ` width="${w}" height="${h}"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}"${size} role="img" aria-label="${label}" focusable="false"${extra}>${body}</svg>`;
}

export function inlineLogo(html, logo, label) {
  return html.replace(LOGO_PLACEHOLDER_RE, (_, attrs) => renderLogoSvg(logo, attrs, label));
}

/** Vite plugin: substitutes placeholders in index.html (dev + build) and in ?raw HTML imports. */
export function kpnLogoPlugin({ file, label }) {
  const logo = loadLogoSvg(file);
  return {
    name: 'kpn-logo-inline',
    enforce: 'pre',
    transformIndexHtml: { order: 'pre', handler: (html) => inlineLogo(html, logo, label) },
    transform(code, id) {
      if (!/\.html\?raw$/.test(id) || !code.includes('KPN_LOGO_SVG')) return null;
      // `?raw` modules are `export default "<json string>"`: decode the placeholder's JSON-escaped
      // attributes, then substitute the JSON-escaped SVG in place.
      return code.replace(LOGO_PLACEHOLDER_RE, (_, attrs = '') =>
        JSON.stringify(renderLogoSvg(logo, JSON.parse(`"${attrs}"`), label)).slice(1, -1));
    },
  };
}
