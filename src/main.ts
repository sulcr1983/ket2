import { createApp } from 'vue'
import App from '@/ui/App.vue'
import { router } from '@/shell/router'
import { registerAppShell } from '@/shell/pwa'
import '@/ui/styles.css'

createApp(App).use(router).mount('#app')
registerAppShell()
