import { rm, mkdir, cp, access } from 'node:fs/promises';
import { constants } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const root = process.cwd();
const dist = path.join(root, 'dist');
const staticFiles = [
  'manifest.json',
  'background.js',
  'popup.html',
  'options.html',
  'newtab.html',
  'README.md',
  '.env.example'
];

const shouldCleanOnly = process.argv.includes('--clean');

async function exists(targetPath) {
  try {
    await access(targetPath, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

async function copyRecursive(source, destination) {
  await cp(source, destination, { recursive: true });
}

async function build() {
  if (await exists(dist)) {
    await rm(dist, { recursive: true, force: true });
  }

  if (shouldCleanOnly) {
    return;
  }

  await mkdir(dist, { recursive: true });

  for (const file of staticFiles) {
    await cp(path.join(root, file), path.join(dist, file));
  }

  await copyRecursive(path.join(root, 'src'), path.join(dist, 'src'));
}

build().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
