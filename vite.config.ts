import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': '/src',
    },
    // Evita que una dependencia cargada de forma diferida (por ejemplo,
    // html2pdf) termine resolviendo otra instancia del runtime de React.
    dedupe: ['react', 'react-dom'],
  },
  optimizeDeps: {
    // Mantiene estable una única instancia del runtime durante el desarrollo.
    include: [
      'react',
      'react-dom',
      'react-dom/client',
      'react-router-dom',
      'lucide-react',
    ],
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          'supabase-vendor': ['@supabase/supabase-js'],
          'motion-vendor': ['framer-motion'],
        },
      },
    },
  },
});
