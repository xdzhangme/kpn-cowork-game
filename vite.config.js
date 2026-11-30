import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Relative base so the build works under any GitHub Pages project path.
// `vite build --mode single` (npm run build:single) produces one self-contained
// dist-single/index.html that opens from file:// without a server: JS, CSS, fonts
// and the logo are inlined, and the data that the normal build fetches at runtime
// (KPN use cases, theme.json) is bundled behind the __SINGLE_FILE__ flag.
export default defineConfig(({ mode }) => {
  const single = mode === 'single';
  return {
    base: './',
    define: { __SINGLE_FILE__: JSON.stringify(single) },
    plugins: single
      ? [
          viteSingleFile({ removeViteModuleLoader: true }),
          {
            // The logo <img> would 404 under file://; main.js swaps in the embedded SVG at startup.
            name: 'single-file-logo-placeholder',
            transformIndexHtml: (html) => html.replace(/(<img class="logo"[^>]*src=")[^"]*"/g, '$1data:,"'),
          },
        ]
      : [],
    build: single
      ? { outDir: 'dist-single', target: 'esnext', assetsInlineLimit: 100_000_000, cssCodeSplit: false, reportCompressedSize: false }
      : {},
  };
});