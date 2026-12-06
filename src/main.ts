import { createApp } from 'vue'
import App from '@/ui/App.vue'
import { router } from '@/shell/router'
import '@/ui/styles.css'

createApp(App).use(router).mount('#app')
