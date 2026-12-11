import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

function assertProductionApiUrl(value) {
  let apiUrl;
  try {
    apiUrl = new URL(String(value || '').trim());
  } catch {
    throw new Error('Set VITE_API_URL to the deployed HTTPS API URL ending in /api.');
  }

  if (
    apiUrl.protocol !== 'https:' ||
    !apiUrl.hostname ||
    apiUrl.pathname.replace(/\/+$/, '') !== '/api' ||
    apiUrl.search ||
    apiUrl.hash ||
    apiUrl.username ||
    apiUrl.password
  ) {
    throw new Error('VITE_API_URL must be an HTTPS URL ending in /api.');
  }
}

export default defineConfig(({ command, mode }) => {
  if (command === 'build') {
    const env = loadEnv(mode, process.cwd(), 'VITE_');
    assertProductionApiUrl(env.VITE_API_URL || process.env.VITE_API_URL);
  }

  return {
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (id.includes('recharts') || id.includes('victory-vendor')) return 'charts';
            if (id.includes('@tanstack')) return 'query';
            if (id.includes('lucide-react')) return 'icons';
            if (id.includes('axios') || id.includes('socket.io')) return 'network';
            return undefined;
          },
        },
      },
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        strategies: 'injectManifest',
        srcDir: 'src',
        filename: 'sw.js',
        injectManifest: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        },
        registerType: 'autoUpdate',
        includeAssets: ['favicon.svg', 'icon.svg'],
        manifest: {
          name: 'Kosowe — School Management',
          short_name: 'Kosowe',
          description: 'The operating system for modern Nigerian schools.',
          theme_color: '#594876',
          background_color: '#faf9fc',
          display: 'standalone',
          start_url: '/',
          icons: [
            {
              src: '/icon.svg',
              sizes: 'any',
              type: 'image/svg+xml',
              purpose: 'any maskable',
            },
          ],
        },
      }),
    ],
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: 'http://localhost:5000',
          changeOrigin: true,
          ws: true,
        },
      },
    },
  };
});
