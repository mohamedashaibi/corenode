import { resolve } from 'path';
import { cpSync, existsSync, mkdirSync } from 'fs';
import { defineConfig, externalizeDepsPlugin } from 'electron-vite';
import vue from '@vitejs/plugin-vue';

const mainOutDir = resolve(__dirname, 'out/main');
const dbSrc = resolve(__dirname, 'electron/db');
const dbDest = resolve(mainOutDir, 'db');

function copyDbPlugin() {
  return {
    name: 'copy-db',
    closeBundle() {
      if (existsSync(dbSrc)) {
        if (!existsSync(dbDest)) mkdirSync(dbDest, { recursive: true });
        cpSync(dbSrc, dbDest, { recursive: true });
      }
    },
  };
}

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin(), copyDbPlugin()],
    build: {
      rollupOptions: {
        input: {
          index: resolve(__dirname, 'electron/main.js'),
        },
        output: {
          entryFileNames: '[name].js',
          format: 'cjs',
        },
      },
      outDir: 'out/main',
    },
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    build: {
      rollupOptions: {
        input: {
          index: resolve(__dirname, 'electron/preload.js'),
        },
        output: {
          entryFileNames: '[name].js',
          format: 'cjs',
        },
      },
      outDir: 'out/preload',
    },
  },
  renderer: {
    root: '.',
    build: {
      rollupOptions: {
        input: {
          index: resolve(__dirname, 'index.html'),
        },
      },
      outDir: 'out/renderer',
    },
    plugins: [vue()],
    resolve: {
      alias: {
        '@': resolve(__dirname, 'src'),
      },
    },
    css: {
      postcss: resolve(__dirname, 'postcss.config.js'),
    },
  },
});
