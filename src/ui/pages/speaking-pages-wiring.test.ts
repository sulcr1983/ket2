import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()
const read = (path: string): string => readFileSync(resolve(root, path), 'utf8')

describe('speaking module pages wiring (T-160)', () => {
  it('registers the module home, scene, session and result routes', () => {
    const router = read('src/shell/router.ts')
    expect(router).toContain("path: '/speaking', name: 'speaking'")
    expect(router).toContain("path: '/speaking/scene/:packId/:sceneId'")
    expect(router).toContain("path: '/speaking/session/:sessionId'")
    expect(router).toContain("path: '/speaking/result/:sessionId'")
    expect(router).toContain('SpeakingHomePage.vue')
    expect(router).toContain('SpeakingScenePage.vue')
    expect(router).toContain('SpeakingSessionPage.vue')
    expect(router).toContain('SpeakingResultPage.vue')
  })

  it('unlocks the speaking tab and rail entry (D-179)', () => {
    const tabbar = read('src/ui/components/AppTabbar.vue')
    expect(tabbar).toContain("SPEAKING_SUBPAGES = new Set(['speakingScene'])")
    expect(tabbar).not.toMatch(/iconOn: 'i-ph-microphone-fill',\s*locked: true/)

    const app = read('src/ui/App.vue')
    expect(app).toContain(
      "RAIL_SPEAKING_ROUTES = new Set(['speakingScene', 'speakingSession', 'speakingResult'])",
    )
    expect(app).not.toMatch(/name: 'speaking', label: '口语', icon: 'i-ph-microphone', locked: true/)
    // 模块首页与场景说明显示底栏；对话轮次与统一反馈是沉浸页
    expect(app).toMatch(/'speaking',\s*'speakingScene',/)
  })

  it('offers a clickable speaking entry on the home page', () => {
    const home = read('src/ui/pages/HomePage.vue')
    expect(home).toContain("router.push({ name: 'speaking' })")
    expect(home).not.toContain("{ key: 'speak', label: '口语'")
  })

  it('module home installs the published pack and reads scenes, results and sessions through services', () => {
    const home = read('src/ui/pages/SpeakingHomePage.vue')
    expect(home).toContain('installSpeakingPackFromUrl(db, { baseUrl: source.baseUrl })')
    expect(home).toContain('listSpeakingScenes(db, id)')
    expect(home).toContain('listSpeakingResults(db, { packId: id })')
    expect(home).toContain('listActiveSpeakingSessions(db, id)')
    expect(home).not.toContain('openDatabase(')
  })

  it('scene page starts the session through the service', () => {
    const scene = read('src/ui/pages/SpeakingScenePage.vue')
    expect(scene).toContain('startSpeakingSession(db, {')
    expect(scene).toContain('getLatestActiveSpeakingSession(db, found.sceneId)')
    expect(scene).toContain('speakingImageUrl(img, packBaseUrl.value)')
    expect(scene).not.toContain('openDatabase(')
  })

  it('session page records through services, degrades without blocking and never opens the database itself', () => {
    const session = read('src/ui/pages/SpeakingSessionPage.vue')
    expect(session).toContain('beginSpokenTurn(db, {')
    expect(session).toContain('answerSpeakingTurn(db, {')
    expect(session).toContain('completeSpeakingSession(db, {')
    expect(session).toContain('recordSpeakingDegrade(db, {')
    expect(session).toContain('getSpeakingTurnAudio(path)')
    expect(session).toContain('rememberSpeakingRecording(sessionId.value, turn.turnId, outcome.pcm)')
    expect(session).toContain('recording?.cancel()')
    // 失败降级不阻断：跳过 / 继续始终可用
    expect(session).toContain("void answer('skip', degrade.value || undefined)")
    expect(session).not.toContain('openDatabase(')
    // 页面不直碰录音器与 ISE（D-198 第 1 条）
    expect(session).not.toContain("from '@/platform/recorder'")
    expect(session).not.toContain("from '@/platform/ise'")
  })

  it('result page replays in memory and deletes the recordings on leave (AC-S04)', () => {
    const result = read('src/ui/pages/SpeakingResultPage.vue')
    expect(result).toContain('getSpeakingReport(db, shownId.value)')
    expect(result).toContain('createSpeakingPlayback(pcm)')
    expect(result).toContain('playback?.release()')
    // 卸载时路由已切走，不能再读 `route.params.sessionId`（会是空串，删不掉录音）
    expect(result).toContain('releaseSpeakingRecordings(shownId.value)')
    expect(result).not.toContain('openDatabase(')
  })

  it('registers the speaking components in the stylesheet', () => {
    const css = read('src/ui/components.css')
    for (const selector of [
      '.bubbles',
      '.bubble',
      '.bubble--peer',
      '.bubble--me',
      '.bubble__role',
      '.bubble__text',
      '.bubble__row',
      '.respond',
      '.scene-img',
    ]) {
      expect(css).toContain(selector)
    }
  })

  it('registers the four pages in the browser gates with the speaking fixture (T-161)', () => {
    const audit = read('scripts/lib/page-audit.mjs')
    for (const id of ['speaking', 'speaking-scene', 'speaking-session', 'speaking-result']) {
      expect(audit).toContain(`id: '${id}'`)
    }
    expect(audit.match(/fixture: 'speaking',\s+ready:/g)).toHaveLength(4)

    expect(read('scripts/lib/fixture-seed.mjs')).toContain('export async function seedSpeaking')
    expect(read('scripts/check-pages.mjs')).toContain("target.fixture === 'speaking'")
    expect(read('scripts/check-font-lg.mjs')).toContain("target.fixture === 'speaking'")
    expect(read('scripts/check-ui.mjs')).toContain("['speaking', '/speaking', '.hero--speaking']")
    expect(read('scripts/check-layout3.mjs')).toContain("id: 'speaking-result'")
    expect(read('scripts/check-portrait-density.mjs')).toContain("id: 'speaking-scene'")
    expect(read('scripts/snapshot-prototype.mjs')).toContain("['speaking-session', '.app[data-template=\"speaking-turn\"][data-variant=\"idle\"]']")
  })
})
