// Maps theme.json token names (docs/VISUAL-SPEC.md section 4) to CSS variables.
import { theme as bundledTheme } from 'virtual:bundled-data';

const toVar = (key) => '--' + key.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());

export function applyTheme(tokens, el = document.documentElement) {
  for (const [key, value] of Object.entries(tokens)) {
    if (typeof value === 'string') el.style.setProperty(toVar(key), value);
  }
}

// CSS holds the defaults; theme.json (served unbundled) overrides them, then
// `overrides` (e.g. per-customer tokens) win. A missing theme.json keeps the defaults.
// The single-file build bundles theme.json instead of fetching it.
export async function loadTheme(overrides = {}) {
  try {
    if (__SINGLE_FILE__) {
      applyTheme(bundledTheme);
    } else {
      const res = await fetch(`${import.meta.env.BASE_URL}theme.json`, { cache: 'no-cache' });
      if (res.ok) applyTheme(await res.json());
    }
  } catch {
    // keep CSS defaults
  }
  applyTheme(overrides);
}
