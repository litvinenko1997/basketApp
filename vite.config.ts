import { defineConfig } from 'vitest/config'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { localUserDatabase } from './scripts/localUserDatabase'

export default defineConfig({
  base: './',
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  plugins: [
    react(),
    localUserDatabase(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      manifest: {
        name: 'basket — Мобильные продажи',
        short_name: 'basket',
        lang: 'ru',
        theme_color: '#6047ee',
        background_color: '#f6f7fb',
        start_url: './',
        scope: './',
        display: 'standalone',
        icons: [
          { src: 'basket.svg', type: 'image/svg+xml', sizes: 'any' },
          { src: 'icon-192.png', type: 'image/png', sizes: '192x192' },
          { src: 'icon-512.png', type: 'image/png', sizes: '512x512' },
        ],
      },
      workbox: {
 importScripts:['push.js'],
        globPatterns: ['**/*.{html,js,css,svg,woff2,ttf,png,webmanifest}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  test: { include: ['tests/**/*.test.ts'] },
  build: { chunkSizeWarningLimit: 850 },
})
