// Copies the files of the site into dist/, the folder that both Cloudflare Pages and GitHub Pages publish.
// Usage: node tools/build-site.mjs
//   SITE_URL   main address for canonical, Open Graph, robots.txt and sitemap.xml
//   BASE_PATH  folder of the site on its host, for example /Snowsill on GitHub Pages
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const OUT = 'dist';
const PUBLISHED = ['index.html', '404.html', 'robots.txt', 'sitemap.xml', '_headers', 'src'];
const WITH_ADDRESS = ['index.html', 'robots.txt', 'sitemap.xml'];
const DEFAULT_URL = 'https://snowsill.d9911.org/';
const SKIPPED = /(\.test\.js|\.DS_Store)$/;

const siteUrl = new URL(process.env.SITE_URL || DEFAULT_URL).href.replace(/\/*$/, '/');
const basePath = (process.env.BASE_PATH ?? '').replace(/\/*$/, '');

rmSync(OUT, { recursive: true, force: true });
for (const path of PUBLISHED) cpSync(path, `${OUT}/${path}`, { recursive: true, filter: (source) => !SKIPPED.test(source) });

function change(path, from, to) {
  const file = `${OUT}/${path}`;
  const text = readFileSync(file, 'utf8');
  if (!text.includes(from)) throw new Error(`${path}: "${from}" is not found`);
  writeFileSync(file, text.replaceAll(from, to));
}

for (const path of WITH_ADDRESS) change(path, DEFAULT_URL, siteUrl);
change('404.html', 'href="/"', `href="${basePath}/"`);
console.log(`${OUT}/ is ready: ${siteUrl}`);
