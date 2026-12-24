// Joins the modules of the snow into one file that is easy to copy into another project.
// Usage: node tools/bundle.mjs          writes src/download/snowsill.js
//        node tools/bundle.mjs --check  fails when that file is out of date
import { readFileSync, writeFileSync } from 'node:fs';

const FOLDER = 'src/features/snow/';
const PARTS = [
  'domain/drift.js', 'domain/looks.js', 'domain/balls.js', 'domain/builder.js', 'domain/grains.js', 'domain/tornado.js', 'domain/wind.js',
  'ui/clothes.js', 'ui/patterns.js', 'ui/painter.js', 'ui/ledges.js', 'snowsill.js',
];
const PUBLIC = '{ mount, DEFAULTS }';
const RESULT = 'src/download/snowsill.js';
const HEADER = `/*! Snowsill: snow you can push, roll and throw. https://snowsill.d9911.org/ Copyright Denis Gutsuliak, terms in LICENSE */
// Built by tools/bundle.mjs from ${FOLDER}; change the sources, not this file.
`;

// Every part keeps its own scope, so equal names in two parts do not clash.
const names = [];
const body = PARTS.map((path) => {
  const source = readFileSync(FOLDER + path, 'utf8');
  const exported = [...source.matchAll(/^export (?:const|function|class) (\w+)/gm)].map(([, name]) => name);
  names.push(...exported);
  const code = source.replace(/^import .*\n/gm, '').replace(/^export /gm, '').trim();
  return `const { ${exported.join(', ')} } = (() => {\n${code}\nreturn { ${exported.join(', ')} };\n})();\n`;
}).join('\n');
const result = `${HEADER}\n${body}\nexport ${PUBLIC};\n`;

if (process.argv.includes('--check')) {
  if (readFileSync(RESULT, 'utf8') !== result) {
    console.error(`${RESULT} is out of date: run npm run bundle`);
    process.exit(1);
  }
  console.log(`OK: ${RESULT} is up to date`);
} else {
  writeFileSync(RESULT, result);
  console.log(`${RESULT}: ${result.length} characters`);
}
