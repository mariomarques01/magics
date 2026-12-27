import { defineConfig } from 'vite';
// base relativa: funciona na raiz do Pages e nas prévias em /preview/<branch>/
export default defineConfig({ base: './', build: { target: 'es2021' } });
