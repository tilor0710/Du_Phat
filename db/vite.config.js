import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const appRoot = path.resolve(fileURLToPath(new URL('../Du_Phat', import.meta.url)))
const packageRoot = path.dirname(fileURLToPath(import.meta.url))
const nodeModules = path.join(packageRoot, 'node_modules')

export default defineConfig({
  root: appRoot,
  plugins: [vue()],
  resolve: {
    alias: [
      { find: /^vue$/, replacement: path.join(nodeModules, 'vue/dist/vue.esm-bundler.js') },
      { find: /^vue-router$/, replacement: path.join(nodeModules, 'vue-router/dist/vue-router.mjs') },
      { find: /^axios$/, replacement: path.join(nodeModules, 'axios/index.js') },
      { find: /^bootstrap(?=\/|$)/, replacement: path.join(nodeModules, 'bootstrap') },
      { find: /^bootstrap-icons(?=\/|$)/, replacement: path.join(nodeModules, 'bootstrap-icons') }
    ]
  },
  server: {
    fs: {
      allow: [appRoot, packageRoot]
    },
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
        rewrite: (requestPath) => requestPath.replace(/^\/api/, '')
      }
    }
  }
})
