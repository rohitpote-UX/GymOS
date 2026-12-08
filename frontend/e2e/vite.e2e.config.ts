// Vite for end-to-end tests: the production build served by `vite preview` on 5190,
// with /api proxied to the e2e backend on 8021 (never the developer's 8000).
// Testing the real build (no React StrictMode, minified, service worker) is what phones get.
import { defineConfig, mergeConfig } from 'vite';
import base from '../vite.config';

const proxy = { '/api': { target: 'http://127.0.0.1:8021', changeOrigin: true } };

export default mergeConfig(
  base,
  defineConfig({
    server: { host: '127.0.0.1', port: 5190, strictPort: true, proxy },
    preview: { host: '127.0.0.1', port: 5190, strictPort: true, proxy },
  }),
  false,
);
