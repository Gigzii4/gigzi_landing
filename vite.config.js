import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // New versions install in the background; the page prompts the user to reload.
      registerType: 'prompt',
      includeAssets: ['favicon-48x48.png', 'apple-touch-icon.png', 'LOGO.png'],
      manifest: {
        id: '/',
        name: 'Gigzi – Book Artists & Performers',
        short_name: 'Gigzi',
        description: 'Find and book singers, DJs, makeup artists, photographers and more for your events.',
        start_url: '/?source=pwa',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#ffffff',
        theme_color: '#070b2a',
        categories: ['lifestyle', 'entertainment', 'shopping'],
        icons: [
          { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: 'Search artists', url: '/search', icons: [{ src: '/pwa-192x192.png', sizes: '192x192' }] },
          { name: 'My orders', url: '/orders', icons: [{ src: '/pwa-192x192.png', sizes: '192x192' }] },
        ],
      },
      workbox: {
        // App shell is precached so the app opens instantly and works offline.
        // Code + root-level icons only; page images (and the large posters) load on demand.
        globPatterns: ['**/*.{js,css,html,ico,svg,woff2}', '*.png'],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.origin === 'https://fonts.googleapis.com' || url.origin === 'https://fonts.gstatic.com',
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts',
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // Artist photos / portfolio images (Cloudinary). API responses are deliberately
            // NOT cached, so one user's data is never served to another on a shared device.
            urlPattern: ({ url, request }) => request.destination === 'image' && url.hostname.endsWith('cloudinary.com'),
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'artist-images',
              expiration: { maxEntries: 300, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
})
