/**
 * 游戏中心运行时唯一业务来源（Phase 3A / D-348）
 *
 * 只描述「有哪些游戏、叫什么、走哪个路由」：
 * - GameHubPage：卡片渲染 / 成绩读取
 * - router.ts：路由 path/name（页面组件仍在 router.ts 显式绑定，不做动态组件注册）
 * - App.vue / AppTabbar.vue：导航高亮归属
 * - preload.ts：iframe 游戏壳预取 key（shellId）
 *
 * `scripts/check-ui.mjs` 与 `scripts/lib/page-audit.mjs` 的运行环境不支持 TS，
 * 保留静态镜像；由 registry.test.ts 断言两边一致。
 */
export type GameId = 'word-connect-3d' | 'town-3d' | 'listen-match' | 'memory-match' | 'whack-a-mole'

export type GameTone = 'mint' | 'sky' | 'amber' | 'violet'

/** vue = 纯 Vue 页面；iframe = 独立静态游戏页（public/game/<id>/） */
export type GameKind = 'vue' | 'iframe'

export interface GameDef {
  id: GameId
  name: string
  sub: string
  desc: string
  icon: string
  cover: string
  tone: GameTone
  /** vue-router 路由 name */
  routeName: string
  /** vue-router 路由 path（含 /games/:packId/ 前缀） */
  routePath: string
  kind: GameKind
  /** iframe 游戏壳预取 key（与 preload.ts 的 SHELLS 一致）；vue 游戏无此字段 */
  shellId?: GameId
}

/** 游戏中心显示的 5 款游戏（听音辨图已于 Phase 3A 下架，QuizPage 的题型仍保留）。 */
export const GAME_DEFS: readonly GameDef[] = [
  {
    id: 'listen-match',
    name: '听音连单词',
    sub: '听音拼词 · 四词一局',
    desc: '听发音，把打乱的单词按正确顺序连起来。',
    icon: 'i-ph-speaker-high',
    cover: '/game/hub/listen.webp',
    tone: 'mint',
    routeName: 'listenMatch',
    routePath: '/games/:packId/listen-match',
    kind: 'vue',
  },
  {
    id: 'whack-a-mole',
    name: '英语打地鼠',
    sub: '听音点词 · 打地鼠',
    desc: '听单词发音，点出举着正确英文单词的地鼠。',
    icon: 'i-ph-game-controller',
    cover: '/game/hub/whack.webp',
    tone: 'mint',
    routeName: 'whackAMole',
    routePath: '/games/:packId/whack-a-mole',
    kind: 'iframe',
    shellId: 'whack-a-mole',
  },
  {
    id: 'word-connect-3d',
    name: '单词连连看',
    sub: '中英配对 · 3D 棋盘',
    desc: '在 3D 棋盘上配对英文和中文，连成两折线就能消除。',
    icon: 'i-ph-puzzle-piece',
    cover: '/game/hub/board.webp',
    tone: 'amber',
    routeName: 'wordConnect3d',
    routePath: '/games/:packId/word-connect-3d',
    kind: 'iframe',
    shellId: 'word-connect-3d',
  },
  {
    id: 'town-3d',
    name: '小镇听音送货',
    sub: '听音选图 · 3D 小镇',
    desc: '听居民要的单词，从两张词图里选对的，卡车送到他家。',
    icon: 'i-ph-truck',
    cover: '/game/hub/town.webp',
    tone: 'sky',
    routeName: 'town3d',
    routePath: '/games/:packId/town-3d',
    kind: 'iframe',
    shellId: 'town-3d',
  },
  {
    id: 'memory-match',
    name: '翻牌记忆',
    sub: '词图配对 · 翻牌',
    desc: '翻开卡片，找出单词和它图片的配对。',
    icon: 'i-ph-cards',
    cover: '/game/hub/memory.webp',
    tone: 'violet',
    routeName: 'memoryMatch',
    routePath: '/games/:packId/memory-match',
    kind: 'vue',
  },
]

/** 所有游戏路由的 name（导航高亮 / 路由守卫共用） */
export const GAME_ROUTE_NAMES: ReadonlySet<string> = new Set(GAME_DEFS.map((g) => g.routeName))

/** 所有 iframe 游戏壳 id（preload.ts 的 SHELLS key 需与之一致） */
export const GAME_SHELL_IDS: readonly string[] = GAME_DEFS.filter((g) => g.kind === 'iframe').map(
  (g) => g.shellId ?? g.id,
)

export function getGameDef(id: string): GameDef | undefined {
  return GAME_DEFS.find((g) => g.id === id)
}
