// Forge blocks inline scripts, and Next.js writes some into index.html.
// Move them into files, then copy the build into the Forge app.
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const OUT = 'out';
const TARGET = '../forge-app/static/app';
const page = join(OUT, 'index.html');

let count = 0;
const html = readFileSync(page, 'utf8').replace(
  /<script(?![^>]*\ssrc=)([^>]*)>([\s\S]*?)<\/script>/g,
  (_match, attributes, code) => {
    const name = `inline-${count++}.js`;
    writeFileSync(join(OUT, name), code);
    return `<script${attributes} src="./${name}"></script>`;
  },
);
writeFileSync(page, html);

rmSync(TARGET, { recursive: true, force: true });
cpSync(OUT, TARGET, { recursive: true });
console.info(`Moved ${count} inline scripts and copied the build to ${TARGET}`);
