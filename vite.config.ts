/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // 'prompt': a new version waits until the person taps "Reload" (see UpdatePrompt),
      // so an update never reloads the app in the middle of typing.
      registerType: 'prompt',
      workbox: {
        // Workbox only caches js/css/html by default. Fonts must be listed
        // or they will not load when the app is offline.
        globPatterns: ['**/*.{js,css,html,woff2,svg,png,ico}'],
      },
      manifest: {
        name: 'Pricely',
        short_name: 'Pricely',
        description: 'Know what your products and services cost and what they should sell for.',
        theme_color: '#0b1010',
        background_color: '#0b1010',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          // "maskable" lets Android crop the icon into a circle or squircle without cutting the mark
          { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
