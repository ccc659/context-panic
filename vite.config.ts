import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => {
  const isPortal = mode === 'portal' || process.env.VITE_BUILD_TARGET === 'portal';
  const buildTarget = isPortal ? 'portal' : 'web';
  const siteUrl = (process.env.VITE_SITE_URL || 'https://contextpanic.com').replace(/\/+$/, '');
  const outDir = isPortal ? 'dist-itch' : 'dist';

  return {
    // itch.io / portal builds MUST use relative asset paths so sandboxed subpaths never 404
    base: isPortal ? './' : '/',
    define: {
      'import.meta.env.VITE_BUILD_TARGET': JSON.stringify(buildTarget),
      'import.meta.env.VITE_SITE_URL': JSON.stringify(siteUrl),
    },
    build: {
      outDir,
      emptyOutDir: true,
      chunkSizeWarningLimit: 1800,
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'vendor-phaser',
                test: /[\\/]node_modules[\\/]phaser[\\/]/,
              },
            ],
          },
        },
      },
    },
    plugins: [
      {
        name: 'context-panic-site-meta',
        transformIndexHtml(html) {
          return html
            .replaceAll('%SITE_URL%', siteUrl)
            .replace('data-build-target="web"', `data-build-target="${buildTarget}"`);
        },
        closeBundle() {
          if (isPortal) return;
          for (const filename of ['robots.txt', 'sitemap.xml', 'llms.txt']) {
            const target = path.resolve(process.cwd(), outDir, filename);
            if (fs.existsSync(target)) {
              const content = fs.readFileSync(target, 'utf8');
              fs.writeFileSync(
                target,
                content.replaceAll('https://contextpanic.com', siteUrl),
                'utf8',
              );
            }
          }
        },
      },
    ],
  };
});
