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
  // D-337：游戏独立成顶层 tab，游戏中心先选词库包再进游戏
  { path: '/games', name: 'games', component: () => import('@/ui/pages/GameHubPage.vue') },

  // ---- 内容包 ----
  { path: '/packs', name: 'packs', component: () => import('@/ui/pages/PacksPage.vue') },
  { path: '/pack/:packId', name: 'pack', component: () => import('@/ui/pages/PackPage.vue') },
  { path: '/pack/:packId/parts', name: 'parts', component: () => import('@/ui/pages/PartsPage.vue') },

  // ---- 词汇 / 错题 ----
  { path: '/words/list', name: 'vocab', component: () => import('@/ui/pages/VocabPage.vue') },
  { path: '/words/detail', name: 'wordDetail', component: () => import('@/ui/pages/WordDetailPage.vue') },
  { path: '/words/lookup', name: 'lookup', component: () => import('@/ui/pages/LookupPage.vue') },
  { path: '/words/wrong', name: 'wrongbook', component: () => import('@/ui/pages/WrongbookPage.vue') },
  { path: '/words/settings', name: 'wordSettings', component: () => import('@/ui/pages/WordSettingsPage.vue') },

  // ---- 学习四关（共用 learning 壳）----
  { path: '/learn/:packId/quiz', name: 'quiz', component: () => import('@/ui/pages/QuizPage.vue') },
  { path: '/learn/:packId/card', name: 'card', component: () => import('@/ui/pages/CardPage.vue') },
  { path: '/learn/:packId/read', name: 'read', component: () => import('@/ui/pages/ReadPage.vue') },
  { path: '/learn/:packId/spell', name: 'spell', component: () => import('@/ui/pages/SpellPage.vue') },
  {
    path: '/learn/:packId/listen-match',
    name: 'listenMatch',
    component: () => import('@/ui/pages/ListeningMatchPage.vue'),
  },
  {
    path: '/games/:packId/word-connect-3d',
    name: 'wordConnect3d',
    component: () => import('@/ui/pages/WordConnect3DPage.vue'),
  },
  {
    path: '/games/:packId/town-3d',
    name: 'town3d',
    component: () => import('@/ui/pages/Town3DPage.vue'),
  },
  {
    path: '/games/:packId/memory-match',
    name: 'memoryMatch',
    component: () => import('@/ui/pages/MemoryMatchPage.vue'),
  },
  {
    path: '/games/:packId/image-choice',
    name: 'imageChoice',
    component: () => import('@/ui/pages/ImageChoicePage.vue'),
  },

  // ---- 结果 / 奖励 ----
  { path: '/result', name: 'result', component: () => import('@/ui/pages/ResultPage.vue') },
  { path: '/reward', name: 'reward', component: () => import('@/ui/pages/RewardPage.vue') },

  // ---- 真题模块（T-152；`quiz` 路由名已被背词识别关占用）----
  { path: '/exam', name: 'exam', component: () => import('@/ui/pages/ExamHomePage.vue') },
  { path: '/exam/pack/:packId', name: 'examPack', component: () => import('@/ui/pages/ExamPackPage.vue') },
  {
    path: '/exam/practice/:sessionId',
    name: 'examPractice',
    component: () => import('@/ui/pages/ExamSessionPage.vue'),
  },
  {
    path: '/exam/mock/:sessionId',
    name: 'examMock',
    component: () => import('@/ui/pages/ExamSessionPage.vue'),
  },
  {
    path: '/exam/report/:sessionId',
    name: 'examReport',
    component: () => import('@/ui/pages/ExamReportPage.vue'),
  },

  // ---- 读课文模块（T-156）----
  { path: '/reading', name: 'reading', component: () => import('@/ui/pages/ReadingHomePage.vue') },
  {
    path: '/reading/passage/:packId/:passageId',
    name: 'readingPassage',
    component: () => import('@/ui/pages/ReadingReaderPage.vue'),
  },

  // ---- 口语模块（T-160）----
  { path: '/speaking', name: 'speaking', component: () => import('@/ui/pages/SpeakingHomePage.vue') },
  {
    path: '/speaking/scene/:packId/:sceneId',
    name: 'speakingScene',
    component: () => import('@/ui/pages/SpeakingScenePage.vue'),
  },
  {
    path: '/speaking/session/:sessionId',
    name: 'speakingSession',
    component: () => import('@/ui/pages/SpeakingSessionPage.vue'),
  },
  {
    path: '/speaking/result/:sessionId',
    name: 'speakingResult',
    component: () => import('@/ui/pages/SpeakingResultPage.vue'),
  },

  // ---- 设置 ----
  { path: '/me', name: 'me', component: () => import('@/ui/pages/MePage.vue') },
  { path: '/me/xunfei', name: 'xunfei', component: () => import('@/ui/pages/XunfeiPage.vue') },
  // D-258：更新记录独立页（服务器分发数据，最新在前）
  { path: '/me/changelog', name: 'changelog', component: () => import('@/ui/pages/ChangelogPage.vue') },

  { path: '/:pathMatch(.*)*', redirect: { name: 'home' } },
]

export const router = createRouter({
  history: createWebHashHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 }),
})
