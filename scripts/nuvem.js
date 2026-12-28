// Empacota as regras do jogo para as funções do servidor:  npm run nuvem
import { build } from 'vite';
await build({ configFile: false, logLevel: 'warn', build: { outDir: 'supabase/functions/_shared', emptyOutDir: false, copyPublicDir: false, minify: false, lib: { entry: 'src/core/daily.js', formats: ['es'], fileName: () => 'jogo.js' } } });
console.log('supabase/functions/_shared/jogo.js atualizado');
