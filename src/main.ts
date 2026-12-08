import { createApp } from 'vue'
import ui from '@nuxt/ui/vue-plugin'
import App from '@/ui/App.vue'
import { router } from '@/shell/router'
import { registerAppShell } from '@/shell/pwa'
import '@/ui/styles.css'

// Nuxt UI 在纯 Vite 模式下靠 vue 插件全局注册组件（UButton/UIcon/...）
createApp(App).use(ui).use(router).mount('#app')
registerAppShell()
