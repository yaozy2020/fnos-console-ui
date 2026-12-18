import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'node:url'

// 组件预览页的构建配置。仅用于本地预览，不进入任何消费方的构建产物。
export default defineConfig({
  root: fileURLToPath(new URL('./demo', import.meta.url)),
  plugins: [vue()],
  // 预览页用相对路径引用资源，便于直接以 file:// 打开构建产物。
  base: './',
  build: {
    outDir: fileURLToPath(new URL('./dist-demo', import.meta.url)),
    emptyOutDir: true,
    // 资源用相对路径，构建产物可以直接用 file:// 打开预览。
    assetsDir: 'assets',
    rollupOptions: {
      output: {
        assetFileNames: 'assets/[name]-[hash][extname]',
        entryFileNames: 'assets/[name]-[hash].js',
      },
      input: {
        // 原样式预览页保持纯静态，与仓库原有结构一致。
        index: fileURLToPath(new URL('./demo/index.html', import.meta.url)),
        // 组件预览页用 Vue 渲染，能实际点击开关、弹窗与提示条。
        components: fileURLToPath(new URL('./demo/components.html', import.meta.url)),
      },
    },
  },
})
