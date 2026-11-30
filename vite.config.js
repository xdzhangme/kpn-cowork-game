import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Relative base so the build works under any GitHub Pages project path.
// `vite build --mode single` (npm run build:single) produces one self-contained
// dist-single/index.html that opens from file:// without a server: JS, CSS, fonts
// and the logo are inlined, and the data that the normal build fetches at runtime
// (KPN use cases, theme.json) is bundled behind the __SINGLE_FILE__ flag.

// `virtual:bundled-data` statically bundles the runtime-fetched files in the single build only.
// Static imports (rather than dynamic import()) keep Vite's preload helper out of the bundle; that
// helper resolves URLs against the document URL and throws under blob:/srcdoc hosts.
const BUNDLED_ID = 'virtual:bundled-data';
const bundledData = (single) => ({
  name: 'bundled-data',
  resolveId: (id) => (id === BUNDLED_ID ? '\0' + BUNDLED_ID : null),
  load: (id) =>
    id !== '\0' + BUNDLED_ID
      ? null
      : single
        ? `import theme from '/public/theme.json';
           import en from '/public/data/kpn-use-cases-en.json';
           import nl from '/public/data/kpn-use-cases-nl.json';
           export { theme, en, nl };`
        : 'export const theme = null, en = null, nl = null;',
});

export default defineConfig(({ mode }) => {
  const single = mode === 'single';
  return {
    base: './',
    define: { __SINGLE_FILE__: JSON.stringify(single) },
    plugins: [
      bundledData(single),
      ...(single
      ? [
          // removeViteModuleLoader must stay off: its regex would strip the start of our IIFE bundle.
          // No preload polyfill is emitted anyway (modulePreload: false).
          viteSingleFile({ removeViteModuleLoader: false }),
          {
            // The logo <img> would 404 under file://; main.js swaps in the embedded SVG at startup.
            name: 'single-file-logo-placeholder',
            transformIndexHtml: (html) => html.replace(/(<img class="logo"[^>]*src=")[^"]*"/g, '$1data:,"'),
          },
          {
            // Hosting sites that show an uploaded file inside a sandboxed iframe (or inject it with
            // document.write) may never run a deferred `type="module"` script, which left the page
            // blank. The bundle is built as a classic IIFE (no top-level await, no imports) and moved to
            // the end of <body>, where it runs during parsing like any plain inline script.
            name: 'single-file-classic-script',
            enforce: 'post',
            generateBundle: {
              order: 'post',
              handler(_options, bundle) {
                const page = bundle['index.html'];
                const re = /<script type="module"(?: crossorigin)?>([\s\S]*?)<\/script>\s*/;
                const m = page && String(page.source).match(re);
                if (!m) throw new Error('single build: inlined module script not found');
                page.source = String(page.source).replace(re, '').replace('</body>', () => `<script>${m[1]}</script>\n</body>`);
              },
            },
          },
        ]
      : []),
    ],
    build: single
      ? {
          outDir: 'dist-single',
          target: 'es2020',
          assetsInlineLimit: 100_000_000,
          cssCodeSplit: false,
          reportCompressedSize: false,
          modulePreload: false,
          rollupOptions: { output: { format: 'iife', inlineDynamicImports: true } },
        }
      : {},
  };
});