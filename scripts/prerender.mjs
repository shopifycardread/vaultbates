/**
 * Post-build pre-render: replaces the static fallback inside <div id="root">
 * in dist/index.html with the full server-rendered <Landing /> output
 * (react-dom/server renderToString). Bingbot and Copilot get the exact same
 * HTML users see — headings, comparison table, pricing, FAQ — with zero
 * cloaking: the client hydrates this markup on mount.
 *
 * Usage: node scripts/prerender.mjs   (run AFTER `vite build`)
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { build } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const distHtml = join(root, 'dist', 'index.html');

// 1. Bundle the SSR entry (tsx) with Vite so JSX/TS/Tailwind resolve.
const ssrResult = await build({
  root,
  logLevel: 'error',
  plugins: [react(), tailwindcss()],
  build: {
    ssr: join(root, 'scripts', 'ssr-entry.tsx'),
    outDir: join(root, 'dist', '.ssr'),
    write: true,
    rollupOptions: { output: { format: 'esm' } },
  },
});
void ssrResult;

// 2. Render the Landing component to static HTML.
// Windows: dynamic import() needs a file:// URL for absolute paths.
const ssrModuleUrl = new URL(
  `file://${join(root, 'dist', '.ssr', 'ssr-entry.js').replace(/\\/g, '/')}`,
).href;
const { renderLanding } = await import(ssrModuleUrl);
const html = renderLanding();

// 3. Swap the fallback content inside <div id="root"> for the pre-render.
const page = readFileSync(distHtml, 'utf8');
const start = page.indexOf('<div id="root">');
const end = page.indexOf('</div>', start);
if (start === -1 || end === -1) {
  console.error('prerender: could not locate <div id="root"> in dist/index.html');
  process.exit(1);
}
const next =
  page.slice(0, start) +
  `<div id="root">${html}</div>` +
  page.slice(page.indexOf('</div>', start) + '</div>'.length);
writeFileSync(distHtml, next);
console.log(
  `prerender: Landing pre-rendered into dist/index.html (${html.length} chars of HTML)`,
);
