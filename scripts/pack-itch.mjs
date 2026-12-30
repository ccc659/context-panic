import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist-itch');
const outZip = path.join(rootDir, 'context-panic-itch.zip');

if (!fs.existsSync(path.join(distDir, 'index.html'))) {
  console.error('dist-itch/index.html not found. Run `npm run build:itch` first.');
  process.exit(1);
}

if (fs.existsSync(outZip)) {
  fs.unlinkSync(outZip);
}

if (process.platform === 'win32') {
  const psCmd = `Compress-Archive -Path '${distDir}\\*' -DestinationPath '${outZip}' -Force`;
  execFileSync('powershell.exe', ['-NoProfile', '-Command', psCmd], { stdio: 'inherit' });
} else {
  execFileSync('zip', ['-r', outZip, '.'], { cwd: distDir, stdio: 'inherit' });
}

const sizeMb = (fs.statSync(outZip).size / (1024 * 1024)).toFixed(3);
console.log(`Packed itch.io bundle: ${outZip} (${sizeMb} MB)`);
