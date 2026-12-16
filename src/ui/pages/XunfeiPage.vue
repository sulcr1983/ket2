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
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useApp } from '@/ui/composables/useApp'
import { getIseKeys, saveIseKeys, clearIseKeys } from '@/services/secrets'
import { evaluateWord } from '@/platform/ise'
import { userText } from '@/ui/composables/errorText'
import { parseIseConfig } from '@/ui/composables/ise-config'

type TestResult = '' | 'ok' | 'fail' | 'invalid'

const router = useRouter()
const app = useApp()

const raw = ref('')
const configured = ref(false)
const busy = ref(false)
const testResult = ref<TestResult>('')
const message = ref('')
/** D-218：操作结果反馈区分 ok / warn / error */
const messageTone = ref<'ok' | 'warn' | 'error'>('ok')

const manual = reactive({ appid: '', apikey: '', apisecret: '' })
const showManual = ref(false)

const parsed = computed(() => parseIseConfig(raw.value))
/** 手动填写优先于自动识别，避免自动识别出错时无法修正。 */
const effective = computed(() => ({
  appid: manual.appid.trim() || parsed.value.appid || '',
  apikey: manual.apikey.trim() || parsed.value.apikey || '',
  apisecret: manual.apisecret.trim() || parsed.value.apisecret || '',
}))
const canSave = computed(() =>
  Boolean(effective.value.appid && effective.value.apikey && effective.value.apisecret),
)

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
  messageTone.value = 'ok'
  try {
    const keys = {
      appid: effective.value.appid,
      apikey: effective.value.apikey,
      apisecret: effective.value.apisecret,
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
      messageTone.value = 'warn'
    } else {
      testResult.value = 'fail'
    }
  } catch (e) {
    testResult.value = 'fail'
    message.value = userText(e)
    messageTone.value = 'error'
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
    manual.appid = ''
    manual.apikey = ''
    manual.apisecret = ''
    showManual.value = false
    testResult.value = ''
    message.value = '已清除配置'
    messageTone.value = 'ok'
  } catch (e) {
    message.value = userText(e)
    messageTone.value = 'error'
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
      <div v-if="configured && testResult === 'ok'" class="banner banner--ok" role="status">
        <UIcon name="i-ph-check-circle-fill" />
        <span>已配置，连接正常。朗读关可以使用真实评分。</span>
      </div>
      <div v-else-if="configured" class="banner" role="status">
        <UIcon name="i-ph-info" />
        <span>已保存配置。朗读关会用它评分；评分失败会自动降级为「先听一遍」。</span>
      </div>
      <div v-else class="banner banner--warn" role="status">
        <UIcon name="i-ph-info" />
        <span>未配置。朗读关会降级为「先听一遍」，不影响背词。</span>
      </div>

      <section class="card">
        <span class="card__title">粘贴配置</span>
        <p class="meta">
          把讯飞控制台给的整段内容粘贴进来，会自动识别出 AppID、APIKey、APISecret（支持
          <code>KEY=VALUE</code>、<code>APPID: xxx</code>、JSON 等格式）。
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
            <b>{{ mask(effective.appid) }}</b>
          </div>
          <div class="row row--between">
            <span class="meta">APIKey</span>
            <b>{{ mask(effective.apikey) }}</b>
          </div>
          <div class="row row--between">
            <span class="meta">APISecret</span>
            <b>{{ mask(effective.apisecret) }}</b>
          </div>
        </div>

        <p v-if="raw.trim() && !canSave" class="meta" role="status">
          没有识别完整，请确认三组信息都在；也可以手动填写。
        </p>

        <button class="link" type="button" :aria-expanded="showManual" @click="showManual = !showManual">
          {{ showManual ? '收起手动填写' : '识别不了？手动填写' }}
        </button>

        <div v-if="showManual" class="stack stack--sm">
          <label class="meta" for="ise-appid">AppID</label>
          <input
            id="ise-appid"
            v-model.trim="manual.appid"
            class="input"
            type="password"
            autocomplete="off"
            spellcheck="false"
            placeholder="填写 AppID"
          />
          <label class="meta" for="ise-apikey">APIKey</label>
          <input
            id="ise-apikey"
            v-model.trim="manual.apikey"
            class="input"
            type="password"
            autocomplete="off"
            spellcheck="false"
            placeholder="填写 APIKey"
          />
          <label class="meta" for="ise-apisecret">APISecret</label>
          <input
            id="ise-apisecret"
            v-model.trim="manual.apisecret"
            class="input"
            type="password"
            autocomplete="off"
            spellcheck="false"
            placeholder="填写 APISecret"
          />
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

        <div v-if="testResult === 'ok'" class="banner banner--ok" role="status">
          <UIcon name="i-ph-check-circle-fill" />
          <span>连接正常，朗读评测已可用。</span>
        </div>
        <div v-else-if="testResult === 'invalid'" class="banner banner--warn" role="status">
          <UIcon name="i-ph-info" />
          <span>配置已保存。测试用的是静音片段，密钥没问题；去朗读关实际读一句就能看到分数。</span>
        </div>
        <div v-else-if="testResult === 'fail'" class="banner banner--error" role="alert">
          <UIcon name="i-ph-warning-circle-fill" />
          <span>连接失败，请检查粘贴的内容是否完整（三段都要有）。</span>
        </div>

        <div
          v-if="message"
          class="banner"
          :class="
            messageTone === 'error'
              ? 'banner--error'
              : messageTone === 'warn'
                ? 'banner--warn'
                : 'banner--ok'
          "
          :role="messageTone === 'error' ? 'alert' : 'status'"
        >
          <UIcon
            :name="
              messageTone === 'error'
                ? 'i-ph-warning-circle-fill'
                : messageTone === 'warn'
                  ? 'i-ph-info'
                  : 'i-ph-check-circle-fill'
            "
          />
          <span>{{ message }}</span>
        </div>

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
