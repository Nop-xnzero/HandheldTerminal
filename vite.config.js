import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import path from 'path'

// Vite 配置（详见 https://vitejs.dev/config/）
// 为 Electron 环境定制：base 设置为 './' 以兼容 file:// 协议
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [vue()],
    base: './',
    define: {
      __URAN_HTTP_BASE_URL__: JSON.stringify(env.BASE_URL || ''),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src')
      }
    },
    server: {
      port: 5173,
      strictPort: true,
    },
    build: {
      outDir: 'dist',
      emptyOutDir: true
    }
  }
})
