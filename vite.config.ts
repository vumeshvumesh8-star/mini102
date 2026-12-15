import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function devProjectZipDownloadPlugin(): Plugin {
  return {
    name: 'dev-project-zip-download',
    configureServer(server) {
      server.middlewares.use('/download-project.zip', (_req, res, next) => {
        const zipPath = path.resolve(process.cwd(), 'clarionbi-project.zip');
        if (!fs.existsSync(zipPath)) {
          next();
          return;
        }
        const stat = fs.statSync(zipPath);
        res.setHeader('Content-Type', 'application/zip');
        res.setHeader('Content-Length', String(stat.size));
        res.setHeader('Content-Disposition', 'attachment; filename="clarionbi-project.zip"');
        fs.createReadStream(zipPath).pipe(res);
      });
    },
  };
}

// Vite configuration with React, Tailwind CSS v4, `@` alias, and production build hardening.
export default defineConfig({
  plugins: [react(), tailwindcss(), devProjectZipDownloadPlugin()],
  resolve: {
    alias: {
      '@': '/src',
    },
  },
  server: {
    port: 5173,
    strictPort: true,
  },
  preview: {
    port: 4173,
    strictPort: true,
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    target: 'es2022',
    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('react-router') || id.includes('react-dom') || id.includes('\\react\\') || id.includes('/react/')) {
            return 'vendor-react';
          }
          if (id.includes('@supabase')) return 'vendor-supabase';
          if (id.includes('lucide-react')) return 'vendor-icons';
          if (id.includes('papaparse') || id.includes('zod')) return 'vendor-data';
          return undefined;
        },
      },
    },
  },
});
