import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  // 生产构建部署在 /admin/ 路径(由后端托管);开发时用根路径便于访问
  base: mode === 'production' ? '/admin/' : '/',
  server: {
    port: 3100,
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
    },
  },
}));
