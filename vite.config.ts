import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ command }) => {
  const isProductionBuild = command === 'build'

  return {
    plugins: [react()],
    // Local development env files may set NODE_ENV=development; never let that leak into a release bundle.
    define: isProductionBuild
      ? { 'process.env.NODE_ENV': JSON.stringify('production') }
      : undefined,
    esbuild: {
      jsxDev: !isProductionBuild,
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            'react-runtime': ['react', 'react-dom'],
            'ui-icons': ['lucide-react'],
          },
        },
      },
    },
    server: {
      host: '0.0.0.0',
      proxy: {
        '/api': { target: 'http://127.0.0.1:8787', changeOrigin: true },
      },
    },
  }
})
