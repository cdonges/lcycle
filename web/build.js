// Bundles www/ into one self-contained page, dist/web/index.html.
// It works from any web host, and also when opened straight from disk.
import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const { outputFiles: [bundle] } = await build({
  entryPoints: ['www/js/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2022', write: false,
});
const css = await readFile('www/style.css', 'utf8');
const js = bundle.text.replaceAll('</script', '<\\/script');

let html = await readFile('www/index.html', 'utf8');
const swap = (from, to) => {
  if (!html.includes(from)) throw new Error(`www/index.html no longer contains ${from}`);
  html = html.replace(from, () => to);
};
swap('<link rel="stylesheet" href="style.css">', `<style>\n${css}</style>`);
const icon = await readFile('www/favicon.png', 'base64');
swap('href="favicon.png"', `href="data:image/png;base64,${icon}"`);
swap('<script type="module" src="js/main.js"></script>\n', '');
swap("default-src 'self'; style-src 'self' 'unsafe-inline'", "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'");
swap("img-src 'self' data:", 'img-src data:');
swap('</body>', `<script>${js}</script>\n</body>`);

await mkdir('dist/web', { recursive: true });
await writeFile('dist/web/index.html', html);
console.log(`built dist/web/index.html (${Math.round(html.length / 1024)} KB)`);
