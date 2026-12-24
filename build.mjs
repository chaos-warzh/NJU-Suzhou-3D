// Bundles src/main.js and its modules into app.js, then writes its size into index.html for the loading percentage.
import { build } from 'esbuild';
import { readFileSync, statSync, writeFileSync } from 'node:fs';
await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  minify: true,
  format: 'esm',
  target: 'es2020',
  outfile: 'app.js',
});
const size = statSync('app.js').size;
writeFileSync('index.html', readFileSync('index.html', 'utf8').replace(/n\/\d+\*100/, `n/${size}*100`));
console.log(`app.js: ${(size / 1024).toFixed(0)} KB`);
