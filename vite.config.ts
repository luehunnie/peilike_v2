import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

// 相对路径产物：根路径或子路径静态托管都能跑（PRD §6）。
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
});
