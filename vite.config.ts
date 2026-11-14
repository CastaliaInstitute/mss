import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import legacy from '@vitejs/plugin-legacy'

export default defineConfig({
  plugins: [
    {
      name: 'mss-add-link-route',
      configureServer(server) {
        server.middlewares.use((request, _response, next) => {
          // Match the directory index behavior used by the production host.
          if (/^\/add\/?(?:\?|$)/.test(request.url || '')) {
            request.url = (request.url || '').replace(/^\/add\/?/, '/add/index.html');
          }
          next();
        });
      },
    },
    react(),
    legacy({
      targets: ['iOS >= 9', 'Safari >= 9'],
      modernPolyfills: true,
      renderLegacyChunks: true,
    })
  ],
  // Served from the root of the custom domain (public/CNAME); GitHub redirects
  // the old castaliainstitute.github.io/MaybeSomethingSeasonal/ URL there.
  base: '/',
  build: {
    outDir: 'dist',
    target: 'es5',
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: false,
      },
    },
  }
})
