<script setup lang="ts">
/**
 * 讯飞服务配置（原型 jade-v3.html `data-screen="xunfei"` / 契约 §9.1.2）
 *
 * 结构**直接采用原型**（lightbar / content--vcenter / banner / card / card__title /
 * input--area / card--tint + row--between / btn--primary btn--block / banner--ok|error），
 * 样式全部来自 `src/ui/components.css`，本页不写 scoped（spec 14 §8.2 第 9 条）。
 *
 * 数据只走 secrets 服务（getIseKeys / saveIseKeys / clearIseKeys），密钥只存本机 IndexedDB，
 * 不上传、不导出、不进备份（D-040 / D-074）。
 */
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useApp } from '@/ui/composables/useApp'
import { getIseKeys, saveIseKeys, clearIseKeys } from '@/services/secrets'
import { evaluateWord } from '@/platform/ise'

type TestResult = '' | 'ok' | 'fail' | 'invalid'

const router = useRouter()
const app = useApp()

const raw = ref('')
const configured = ref(false)
const busy = ref(false)
const testResult = ref<TestResult>('')
const message = ref('')

interface Parsed {
  appid?: string
  apikey?: string
  apisecret?: string
}

/** 从整段粘贴内容里识别三个字段（容忍 KEY=VALUE、引号、多余空白） */
function parseConfig(text: string): Parsed {
  const out: Parsed = {}
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/)
    if (!m) continue
    const key = m[1].toUpperCase()
    const value = m[2].trim().replace(/^["']|["']$/g, '')
    if (!value) continue
    if (key.includes('APISECRET')) out.apisecret = value
    else if (key.includes('APIKEY')) out.apikey = value
    else if (key.includes('APPID')) out.appid = value
  }
  return out
}

const parsed = computed(() => parseConfig(raw.value))
const canSave = computed(() => Boolean(parsed.value.appid && parsed.value.apikey && parsed.value.apisecret))

function mask(v?: string): string {
  if (!v) return '未识别'
  if (v.length <= 6) return `${v.slice(0, 2)}****`
  return `${v.slice(0, 4)}****${v.slice(-2)}`
}

async function load(): Promise<void> {
  await app.boot()
  const db = app.db.value
  if (!db) return
  const keys = await getIseKeys(db).catch(() => null)
  configured.value = Boolean(keys)
}

async function save(): Promise<void> {
  const db = app.db.value
  if (!db || busy.value || !canSave.value) return
  busy.value = true
  testResult.value = ''
  message.value = ''
  try {
    const keys = {
      appid: parsed.value.appid!,
      apikey: parsed.value.apikey!,
      apisecret: parsed.value.apisecret!,
    }
    await saveIseKeys(db, keys)
    configured.value = true

    // 用 0.1s 静音 PCM 探一次连通性：
    // 讯飞对空音频会回 48195/invalid-audio —— 说明密钥与签名已通过；
    // network 才是真的连不上；no-key 说明保存失败。
    const silent = new ArrayBuffer(3200)
    const outcome = await evaluateWord({ refText: 'test', pcm: silent }, { keys })
    if (outcome.ok) {
      testResult.value = 'ok'
    } else if (outcome.reason === '48195' || outcome.reason === 'invalid-audio') {
      testResult.value = 'invalid'
    } else if (outcome.reason === 'offline') {
      testResult.value = 'invalid'
      message.value = '当前离线，已保存配置，联网后可在朗读关验证。'
    } else {
      testResult.value = 'fail'
    }
  } catch (e) {
    testResult.value = 'fail'
    message.value = e instanceof Error ? e.message : String(e)
  } finally {
    busy.value = false
  }
}

async function clear(): Promise<void> {
  const db = app.db.value
  if (!db || busy.value) return
  busy.value = true
  try {
    await clearIseKeys(db)
    configured.value = false
    raw.value = ''
    testResult.value = ''
    message.value = '已清除配置'
  } catch (e) {
    message.value = e instanceof Error ? e.message : String(e)
  } finally {
    busy.value = false
  }
}

function back(): void {
  router.push({ name: 'me' })
}

onMounted(load)
</script>

<template>
  <section class="screen">
    <div class="lightbar">
      <div class="topbar">
        <button class="iconbtn iconbtn--plain" type="button" aria-label="返回" @click="back">
          <UIcon name="i-ph-caret-right" class="rotate-180" />
        </button>
        <div class="topbar__title">讯飞服务</div>
      </div>
    </div>

    <div class="content content--vcenter">
      <div v-if="configured && testResult === 'ok'" class="banner banner--ok">
        <UIcon name="i-ph-check-circle-fill" />
        <span>已配置，连接正常。朗读关可以使用真实评分。</span>
      </div>
      <div v-else-if="configured" class="banner">
        <UIcon name="i-ph-info" />
        <span>已保存配置。朗读关会用它评分；评分失败会自动降级为「先听一遍」。</span>
      </div>
      <div v-else class="banner banner--warn">
        <UIcon name="i-ph-info" />
        <span>未配置。朗读关会降级为「先听一遍」，不影响背词。</span>
      </div>

      <section class="card">
        <span class="card__title">粘贴配置</span>
        <p class="meta">
          把讯飞控制台给的整段内容粘贴进来，会自动识别出 AppID、APIKey、APISecret。
        </p>

        <textarea
          v-model="raw"
          class="input input--area"
          rows="4"
          placeholder="例如：&#10;XFYUN_ISE_APPID=12345678&#10;XFYUN_ISE_APIKEY=abcdef...&#10;XFYUN_ISE_APISECRET=123456..."
          aria-label="粘贴讯飞配置"
        />

        <div class="card card--tint stack stack--sm">
          <div class="row row--between">
            <span class="meta">AppID</span>
            <b>{{ mask(parsed.appid) }}</b>
          </div>
          <div class="row row--between">
            <span class="meta">APIKey</span>
            <b>{{ mask(parsed.apikey) }}</b>
          </div>
          <div class="row row--between">
            <span class="meta">APISecret</span>
            <b>{{ mask(parsed.apisecret) }}</b>
          </div>
        </div>

        <p class="meta">密钥只保存在本机，不会上传、不导出、不进备份。</p>

        <button
          class="btn btn--primary btn--block"
          type="button"
          :disabled="!canSave || busy"
          @click="save"
        >
          {{ busy ? '保存并测试中…' : '保存并测试' }}
        </button>

        <div v-if="testResult === 'ok'" class="banner banner--ok">
          <UIcon name="i-ph-check-circle-fill" />
          <span>连接正常，朗读评测已可用。</span>
        </div>
        <div v-else-if="testResult === 'invalid'" class="banner banner--warn">
          <UIcon name="i-ph-info" />
          <span>配置已保存。测试用的是静音片段，密钥没问题；去朗读关实际读一句就能看到分数。</span>
        </div>
        <div v-else-if="testResult === 'fail'" class="banner banner--error">
          <UIcon name="i-ph-warning-circle-fill" />
          <span>连接失败，请检查粘贴的内容是否完整（三段都要有）。</span>
        </div>

        <p v-if="message" class="meta">{{ message }}</p>

        <button
          v-if="configured"
          class="btn btn--ghost btn--block"
          type="button"
          :disabled="busy"
          @click="clear"
        >
          清除配置
        </button>
      </section>
    </div>
  </section>
</template>
