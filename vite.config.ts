import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';
import { copyFileSync, mkdirSync, existsSync, readdirSync } from 'fs';

const entry = process.env.VITE_ENTRY || 'content';
const isPopup = entry === 'popup';

function copyStaticFiles() {
  return {
    name: 'copy-static-files',
    closeBundle() {
      const distDir = 'dist';

      if (!existsSync(distDir)) {
        mkdirSync(distDir, { recursive: true });
      }

      if (existsSync('manifest.json')) {
        copyFileSync('manifest.json', `${distDir}/manifest.json`);
      }

      if (existsSync('popup.html')) {
        copyFileSync('popup.html', `${distDir}/popup.html`);
      }

      if (existsSync('src/ui/popup/popup.css')) {
        copyFileSync('src/ui/popup/popup.css', `${distDir}/popup.css`);
      }

      if (existsSync('src/content/content.css')) {
        copyFileSync('src/content/content.css', `${distDir}/content.css`);
      }

      const srcIconsDir = 'src/icons';
      const distIconsDir = `${distDir}/assets/icons`;

      if (!existsSync(distIconsDir)) {
        mkdirSync(distIconsDir, { recursive: true });
      }

      if (existsSync(srcIconsDir)) {
        const iconFiles = readdirSync(srcIconsDir);
        for (const file of iconFiles) {
          if (file.endsWith('.png')) {
            copyFileSync(`${srcIconsDir}/${file}`, `${distIconsDir}/${file}`);
          }
        }
      }

      console.log(`[SecretDrop] Static files copied to ${distDir}/`);
    },
  };
}

const entries: Record<string, string> = {
  content: resolve(__dirname, 'src/content/index.ts'),
  'service-worker': resolve(__dirname, 'src/background/service-worker.ts'),
  popup: resolve(__dirname, 'src/ui/popup/index.tsx'),
};

export default defineConfig({
  plugins: [
    ...(isPopup ? [react()] : []),
    copyStaticFiles(),
  ],
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    target: 'esnext',
    minify: false,
    rollupOptions: {
      input: entries[entry],
      output: {
        entryFileNames: `${entry}.js`,
        format: 'iife',
        inlineDynamicImports: true,
        name: isPopup ? 'SecretDropPopup' : undefined,
      },
    },
  },
  resolve: {
    alias: { '@': resolve(__dirname, 'src') },
  },
});
