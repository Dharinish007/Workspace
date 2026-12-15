import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

function companionAutoStartPlugin(): Plugin {
  const ensureCompanion = async (httpServer: { once: (ev: string, fn: () => void) => void } | null) => {
    try {
      const { startCompanionServer } = await import('./server/index');
      const handle = await startCompanionServer({ port: Number(process.env.COMPANION_PORT || 3031), host: '127.0.0.1' });
      httpServer?.once('close', () => {
        void handle.close();
      });
    } catch (err) {
      const code = (err as { code?: string } | null)?.code;
      if (code !== 'EADDRINUSE') {
        console.warn('[vite-companion] could not auto-start companion server:', err);
      }
    }
  };

  return {
    name: 'workspace-companion-autostart',
    configureServer(server) {
      void ensureCompanion(server.httpServer);
    },
    configurePreviewServer(server) {
      void ensureCompanion(server.httpServer);
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), companionAutoStartPlugin()],
  server: {
    port: 5173,
    host: true,
    warmup: {
      clientFiles: [
        './src/main.tsx',
        './src/App.tsx',
        './src/context/WorkspaceContext.tsx',
        './src/components/dashboard/DashboardModule.tsx',
      ],
    },
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3031',
        changeOrigin: true,
      },
    },
  },
  optimizeDeps: {
    include: ['react', 'react-dom', 'react-router-dom', 'lucide-react'],
  },
  preview: {
    port: 4173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3031',
        changeOrigin: true,
      },
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (
            id.includes('node_modules/react/') ||
            id.includes('node_modules/react-dom/') ||
            id.includes('node_modules/react-router') ||
            id.includes('node_modules/scheduler/')
          ) {
            return 'vendor-react';
          }
          if (id.includes('node_modules/framer-motion/') || id.includes('node_modules/motion-')) {
            return 'vendor-motion';
          }
          if (id.includes('node_modules/lucide-react/')) {
            return 'vendor-icons';
          }
          if (id.includes('node_modules/@supabase/')) {
            return 'vendor-supabase';
          }
        },
      },
    },
  },
});
