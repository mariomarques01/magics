import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig } from 'vite';

// Grava dist/sw.js com a lista de arquivos do jogo e seus hashes (modelo em src/sw.js)
const sw = () => {
  let out;
  return {
    name: 'magics-sw', apply: 'build', configResolved(c) { out = join(c.root, c.build.outDir); },
    closeBundle(error) {
      if (error) return;
      const names = readdirSync(out, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name).slice(out.length + 1).replaceAll('\\', '/'));
      const files = names.filter((f) => f !== 'sw.js' && !f.startsWith('telas/')).sort().map((f) => [f, 'sha256-' + createHash('sha256').update(readFileSync(join(out, f))).digest('base64')]);
      const model = readFileSync(new URL('./src/sw.js', import.meta.url), 'utf8'), version = createHash('sha256').update(model + JSON.stringify(files)).digest('hex').slice(0, 12);
      writeFileSync(join(out, 'sw.js'), model.replace('= __FILES__', () => '= ' + JSON.stringify(files)).replace("'__VERSION__'", `'${version}'`));
    },
  };
};
// base relativa: funciona na raiz do Pages e nas prévias em /preview/<branch>/
export default defineConfig({ base: './', build: { target: 'es2021' }, plugins: [sw()] });
