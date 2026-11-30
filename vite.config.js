import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
  root: 'client',
  plugins: [vue()],
  server: {
    proxy: {
      '/api': 'http://127.0.0.1:3000'
    }
  }
});