// What only a build does. The cities' files get a mark of their content in their names, so that a browser can keep them for good,
// and the big ones are packed, so that they stay small on a host that packs nothing itself. The licences are written beside them.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const FROM = 'public/data/', LIBS = 'node_modules/', RULE = `\n\n${'='.repeat(100)}\n`;

/** { 'toronto.bin': 'toronto-0a1b2c3d4e.bin' }: what each file is called on the site. */
const named = () => Object.fromEntries(readdirSync(FROM).filter((f) => /\.(bin|json)$/.test(f)).map((f) => [f, f.replace('.', `-${createHash('sha256').update(readFileSync(FROM + f)).digest('hex').slice(0, 10)}.`)]));

/** The libraries inside MapLibre's own files, which arrive already put together: their source maps name every file that went in. */
function inside() {
  const maps = ['maplibre-gl', 'maplibre-gl-worker'].map((f) => JSON.parse(readFileSync(`${LIBS}maplibre-gl/dist/${f}.mjs.map`)));
  return [...new Set(maps.flatMap((m) => m.sources).map((s) => /.*node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(s)?.[1]).filter(Boolean))].sort();
}
/** A library's licence, from its own file or else from the end of its README. */
function licence(name) {
  const file = readdirSync(LIBS + name).find((f) => /^licen[cs]e/i.test(f)), text = file ? readFileSync(`${LIBS}${name}/${file}`, 'utf8') : /## License[^]*/i.exec(readFileSync(`${LIBS}${name}/README.md`, 'utf8'))?.[0];
  if (!text) throw new Error(`No licence found for ${name}`);
  return `${RULE}${name} ${JSON.parse(readFileSync(`${LIBS}${name}/package.json`)).version}\n${'='.repeat(100)}\n\n${text.trim()}`;
}
const licences = () => `Diorama is made with the software below. These are its licences.\nMapLibre GL JS comes first, then the libraries inside it, then Three.js, and last Overpass, the typeface.${['maplibre-gl', ...inside(), 'three', '@fontsource-variable/overpass'].map(licence).join('')}\n`;

export function release() {
  let names, out;
  return {
    name: 'release', apply: 'build',
    config() { names = named(); return { define: { DATA_FILES: JSON.stringify(names) } }; },
    configResolved(c) { out = `${c.build.outDir}/`; },
    writeBundle() {
      for (const [file, name] of Object.entries(names)) { const bytes = readFileSync(FROM + file); writeFileSync(`${out}data/${name}`, file.endsWith('.bin') ? gzipSync(bytes, { level: 9 }) : bytes); rmSync(`${out}data/${file}`); }
      writeFileSync(`${out}licences.txt`, licences()); writeFileSync(`${out}data/licence.txt`, readFileSync('tools/data-licence.txt'));
    },
  };
}
