import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const devApiProxyTarget = env.VITE_DEV_API_PROXY_TARGET || 'http://127.0.0.1:8000'

  return {
    plugins: [react(), tailwindcss()],
    server: {
      watch: {
        ignored: [
          '**/.git/**',
          '**/.venv/**',
          '**/node_modules/**',
          '**/dist/**',
          '**/output/**',
          '**/.playwright-cli/**',
          '**/.codex/**',
          '**/exports/**',
          '**/figma-audit-*/**',
          '**/__pycache__/**',
          '**/*.pyc',
          '**/*.log',
        ],
      },
      proxy: {
        '/api': {
          target: devApiProxyTarget,
          changeOrigin: true,
        },
      },
    },
  }
})
