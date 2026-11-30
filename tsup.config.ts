import { defineConfig } from 'tsup';

export default defineConfig((options) => {
  return {
    entry: ['src/index.ts'],
    outDir: 'dist',
    format: ['iife'],
    bundle: true,
    splitting: false,
    sourcemap: !!options.watch,
    clean: true,
    minify: true,
    target: 'es2020',
    outExtension() {
      return {
        js: '.js',
      };
    }
  }
});
