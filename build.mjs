import { build } from 'esbuild';
import { mkdir, copyFile, rm } from 'node:fs/promises';
import { join } from 'node:path';

const root = process.cwd();
const dist = join(root, 'dist');

async function ensureDist() {
  await rm(dist, { recursive: true, force: true });
  await mkdir(dist, { recursive: true });
}

async function copyStaticFiles() {
  const files = [
    'manifest.json',
    'README.md',
    '.env.example',
    'popup.html',
    'options.html',
    'newtab.html',
  ];

  await Promise.all(
    files.map(async (file) => {
      await copyFile(join(root, file), join(dist, file));
    }),
  );

  await copyFile(join(dist, 'background.js'), join(root, 'background.js'));
}

async function bundle() {
  await build({
    entryPoints: {
      background: 'src/background/service-worker.js',
      'content-blocker': 'src/content/block-page.js',
      popup: 'src/popup/index.js',
      options: 'src/options/index.js',
      newtab: 'src/newtab/index.js',
    },
    bundle: true,
    format: 'esm',
    platform: 'browser',
    target: ['chrome120'],
    outdir: dist,
    entryNames: '[name]',
    sourcemap: true,
    logLevel: 'info',
    loader: {
      '.js': 'jsx',
    },
    define: {
      'process.env.NODE_ENV': '"production"',
    },
  });
}

async function main() {
  await ensureDist();
  await bundle();
  await copyStaticFiles();
}

await main();