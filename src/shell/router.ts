/**
 * 路由（spec 12 §4 页面清单 + §3.1 导航）
 * 顶层 3 个 tab：home / words / stats
 * 其余为子流程页，命名与 AppTabbar 的高亮判定保持一致。
 */
import { createRouter, createWebHashHistory, type RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  // ---- 顶层 tab ----
  { path: '/', name: 'home', component: () => import('@/ui/pages/HomePage.vue') },
  { path: '/words', name: 'words', component: () => import('@/ui/pages/WordsPage.vue') },
  { path: '/stats', name: 'stats', component: () => import('@/ui/pages/StatsPage.vue') },

  // ---- 内容包 ----
  { path: '/packs', name: 'packs', component: () => import('@/ui/pages/PacksPage.vue') },
  { path: '/pack/:packId', name: 'pack', component: () => import('@/ui/pages/PackPage.vue') },
  { path: '/pack/:packId/parts', name: 'parts', component: () => import('@/ui/pages/PartsPage.vue') },
  { path: '/pack/:packId/guide', name: 'guide', component: () => import('@/ui/pages/GuidePage.vue') },

  // ---- 词汇 / 错题 ----
  { path: '/words/list', name: 'vocab', component: () => import('@/ui/pages/VocabPage.vue') },
  { path: '/words/wrong', name: 'wrongbook', component: () => import('@/ui/pages/WrongbookPage.vue') },
  { path: '/words/settings', name: 'wordSettings', component: () => import('@/ui/pages/WordSettingsPage.vue') },

  // ---- 学习四关（共用 learning 壳）----
  { path: '/learn/:packId/quiz', name: 'quiz', component: () => import('@/ui/pages/QuizPage.vue') },
  { path: '/learn/:packId/card', name: 'card', component: () => import('@/ui/pages/CardPage.vue') },
  { path: '/learn/:packId/read', name: 'read', component: () => import('@/ui/pages/ReadPage.vue') },
  { path: '/learn/:packId/spell', name: 'spell', component: () => import('@/ui/pages/SpellPage.vue') },

  // ---- 结果 / 奖励 ----
  { path: '/result', name: 'result', component: () => import('@/ui/pages/ResultPage.vue') },
  { path: '/reward', name: 'reward', component: () => import('@/ui/pages/RewardPage.vue') },

  // ---- 设置 ----
  { path: '/me', name: 'me', component: () => import('@/ui/pages/MePage.vue') },
  { path: '/me/xunfei', name: 'xunfei', component: () => import('@/ui/pages/XunfeiPage.vue') },

  { path: '/:pathMatch(.*)*', redirect: { name: 'home' } },
]

export const router = createRouter({
  history: createWebHashHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 }),
})
