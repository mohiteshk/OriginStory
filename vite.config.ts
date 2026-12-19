import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import fs from 'node:fs';
import path from 'node:path';

function walkDir(dir: string, baseDir: string, acc: string[]): void {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkDir(full, baseDir, acc);
    } else if (/\.(png|jpe?g|webp)$/i.test(entry.name)) {
      const rel = path.relative(baseDir, full).replace(/\\/g, '/');
      acc.push(`/${rel}`);
    }
  }
}

function dropinAssetsPlugin(): Plugin {
  const virtualId = 'virtual:dropin-assets';
  const resolvedId = '\0' + virtualId;

  return {
    name: 'dropin-assets-manifest',
    resolveId(id) {
      if (id === virtualId) return resolvedId;
      return undefined;
    },
    load(id) {
      if (id !== resolvedId) return undefined;
      const publicDir = path.resolve(__dirname, 'public');
      const assetsDir = path.join(publicDir, 'assets');
      const files: string[] = [];
      walkDir(assetsDir, publicDir, files);
      return `export default ${JSON.stringify(files)};`;
    }
  };
}

const basePath = process.env.VITE_BASE_PATH || '/';

export default defineConfig({
  base: basePath,
  plugins: [
    dropinAssetsPlugin(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/*.png', 'assets/**/*'],
      manifest: {
        name: 'Volume 1: Gokarna & The First Date',
        short_name: 'Gokarna Story',
        description: 'A cozy, funny 16-bit playable scrapbook celebrating our origin story.',
        theme_color: '#1a1a2e',
        background_color: '#1a1a2e',
        display: 'fullscreen',
        display_override: ['fullscreen', 'standalone'],
        orientation: 'landscape',
        start_url: basePath,
        scope: basePath,
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any maskable'
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable'
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,jpg,jpeg,webp,svg,woff2}'],
        maximumFileSizeToCacheInBytes: 10 * 1024 * 1024
      }
    })
  ],
  server: {
    host: true,
    port: 5173
  }
});
