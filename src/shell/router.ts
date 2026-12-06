import { createRouter, createWebHashHistory } from 'vue-router'
import StartPage from '@/ui/pages/StartPage.vue'

export const router = createRouter({
  history: createWebHashHistory(),
  routes: [{ path: '/', name: 'start', component: StartPage }],
})
