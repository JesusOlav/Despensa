import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Despensa Familiar',
        short_name: 'Despensa',
        description:
          'Inventario, lista de faltantes, alertas de caducidad y recetas para la despensa familiar.',
        lang: 'es-MX',
        theme_color: '#2f6b4f',
        background_color: '#f4f7f2',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Precachea el shell de la app (JS/CSS/HTML/iconos). Los datos
        // (inventario, faltantes, etc.) no se cachean aqui: eso lo maneja
        // src/lib/offlineCache.js guardando en localStorage la ultima
        // copia leida de Supabase, para el modo offline de solo lectura.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
      },
    }),
  ],
})
