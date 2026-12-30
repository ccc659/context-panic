import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist-itch');

const target = process.env.ITCH_TARGET || process.argv[2];
if (!target) {
  console.error('Missing itch.io target. Usage:');
  console.error('  $env:ITCH_TARGET="<your-itch-username>/context-panic:html5"; npm run deploy:itch');
  console.error('  or: node scripts/deploy-itch.mjs <your-itch-username>/context-panic:html5');
  process.exit(1);
}

if (!fs.existsSync(path.join(distDir, 'index.html'))) {
  console.error('dist-itch/index.html not found. Run `npm run build:itch` first.');
  process.exit(1);
}

const butlerBin =
  process.platform === 'win32' && fs.existsSync('D:\\Tools\\butler\\butler.exe')
    ? 'D:\\Tools\\butler\\butler.exe'
    : 'butler';

execFileSync(butlerBin, ['push', distDir, target], { stdio: 'inherit' });
