<script setup lang="ts">
/**
 * 背词设置（D-089 / spec 12 §4.2 / spec 14 §4.2）
 *
 * - 作用范围：全局（L1）/ 仅当前词库（L2）；任务内临时改为 L3，不在此页持久化。
 * - 关卡：预设、开关、顺序；识别关不可关闭。
 * - 拼写方式 / 自动发音 / 字号 / 每日额度 / 宠物开关。
 * - 样式全部来自 `src/ui/components.css`，本页不写 scoped（spec 14 §8.2 第 9 条）。
 */
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useApp } from '@/ui/composables/useApp'
import { applyFontSize } from '@/ui/composables/useFontSize'
import {
  QUOTA_OPTIONS,
  REV_OPTIONS,
  parsePositiveCount,
  parseRevLimitInput,
} from '@/ui/composables/learningOptions'
import {
  applyGatePreset,
  applyPackGatePreset,
  getLearningSettings,
  updateLearningSettings,
  updatePackGateModules,
  type LearningSettings,
  type SpellMode,
} from '@/services/settings'
import { getPetSettings, updatePetSettings, type PetSettings } from '@/services/pet/settings'
import type { GatePreset, LearningGate } from '@/core/gates'
import { userText } from '@/ui/composables/errorText'

type Scope = 'global' | 'pack'

const GATES: Array<{ id: LearningGate; label: string; icon: string; hint: string }> = [
  { id: 'recognition', label: '识别', icon: 'i-ph-eye', hint: '必开；唯一评分点' },
  { id: 'card', label: '词卡', icon: 'i-ph-cards', hint: '看词形、释义与例句' },
  { id: 'reading', label: '朗读', icon: 'i-ph-microphone', hint: '讯飞评分，失败可降级' },
  { id: 'spelling', label: '拼写', icon: 'i-ph-keyboard', hint: '字母块或键盘输入' },
]

const PRESETS: Array<{ id: GatePreset; label: string }> = [
  { id: 'full', label: '全套' },
  { id: 'recognition-only', label: '只识别' },
  { id: 'recognition-spelling', label: '识别 + 默写' },
]

const SPELL_MODES: Array<{ id: SpellMode; label: string }> = [
  { id: 'tiles', label: '字母块' },
  { id: 'keyboard', label: '键盘输入' },
]

const FONT_SIZES: Array<{ id: 'medium' | 'large'; label: string }> = [
  { id: 'medium', label: '标准' },
  { id: 'large', label: '大字体' },
]

const router = useRouter()
const app = useApp()

const loading = ref(true)
const busy = ref(false)
const settings = ref<LearningSettings>()
const pet = ref<PetSettings>()
const scope = ref<Scope>('global')
const message = ref('')
const error = ref('')

const packId = computed(() => app.current.value?.packId)
const packName = computed(() => app.current.value?.meta.name ?? '未选择词库')
const packOverrideCount = computed(() => {
  const modules = packId.value ? settings.value?.byPack[packId.value] : undefined
  return modules ? Object.keys(modules).length : 0
})

function effective(gate: LearningGate): 'on' | 'off' {
  const current = settings.value
  if (!current) return 'on'
  const globalState = current.modulesL1[gate] ?? 'on'
  if (scope.value === 'pack' && packId.value) {
    return current.byPack[packId.value]?.[gate] ?? globalState
  }
  return globalState
}

function notify(text: string): void {
  message.value = text
  error.value = ''
  setTimeout(() => (message.value = ''), 1800)
}

function fail(e: unknown): void {
  error.value = userText(e, '保存失败')
  message.value = ''
}

async function load(): Promise<void> {
  loading.value = true
  try {
    await app.boot()
    const db = app.db.value
    if (!db) return
    const [learning, petSettings] = await Promise.all([getLearningSettings(db), getPetSettings(db)])
    settings.value = learning
    pet.value = petSettings
    applyFontSize(learning.fontSize)
  } catch (e) {
    fail(e)
  } finally {
    loading.value = false
  }
}

async function patch(part: Partial<LearningSettings>): Promise<void> {
  const db = app.db.value
  if (!db || busy.value) return
  busy.value = true
  try {
    const next = await updateLearningSettings(db, part)
    settings.value = next
    if (part.fontSize) applyFontSize(next.fontSize)
    notify('已保存')
  } catch (e) {
    fail(e)
  } finally {
    busy.value = false
  }
}

async function toggleGate(gate: LearningGate): Promise<void> {
  if (gate === 'recognition') return
  const db = app.db.value
  const current = settings.value
  if (!db || !current || busy.value) return
  const next = effective(gate) === 'on' ? 'off' : 'on'
  busy.value = true
  try {
    if (scope.value === 'pack' && packId.value) {
      settings.value = await updatePackGateModules(db, packId.value, {
        ...(current.byPack[packId.value] ?? {}),
        [gate]: next,
      })
    } else {
      settings.value = await updateLearningSettings(db, {
        modulesL1: { ...current.modulesL1, [gate]: next },
      })
    }
    notify('关卡设置已保存')
  } catch (e) {
    fail(e)
  } finally {
    busy.value = false
  }
}

async function preset(id: GatePreset): Promise<void> {
  const db = app.db.value
  if (!db || busy.value) return
  if (scope.value === 'pack' && !packId.value) {
    error.value = '先在词库商店装一个词库，再设置仅当前词库'
    return
  }
  busy.value = true
  try {
    settings.value =
      scope.value === 'pack' && packId.value
        ? await applyPackGatePreset(db, packId.value, id)
        : await applyGatePreset(db, id)
    notify(scope.value === 'pack' ? '已应用到当前词库' : '已应用到全局')
  } catch (e) {
    fail(e)
  } finally {
    busy.value = false
  }
}

async function resetPackLayer(): Promise<void> {
  const db = app.db.value
  if (!db || !packId.value || busy.value) return
  busy.value = true
  try {
    settings.value = await updatePackGateModules(db, packId.value, null)
    notify('已恢复跟随全局')
  } catch (e) {
    fail(e)
  } finally {
    busy.value = false
  }
}

async function move(index: number, delta: number): Promise<void> {
  const current = settings.value
  if (!current) return
  const target = index + delta
  if (target < 0 || target >= current.stepOrder.length) return
  const order = [...current.stepOrder]
  const [item] = order.splice(index, 1)
  order.splice(target, 0, item)
  await patch({ stepOrder: order })
}

/** D-206：额度不设最高值，可手动填写任意正整数；失焦或回车提交。 */
async function commitQuota(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const value = parsePositiveCount(input.value)
  if (value === null) {
    fail(new Error('wordPerDay must be a positive integer'))
    input.value = String(settings.value?.wordPerDay ?? '')
    return
  }
  if (value !== settings.value?.wordPerDay) await patch({ wordPerDay: value })
}

/** D-206：复习上限同样可手动填写；留空 = 不限。 */
async function commitRevLimit(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const value = parseRevLimitInput(input.value)
  if (value === undefined) {
    fail(new Error('revLimit must be a positive integer or null'))
    input.value = settings.value?.revLimit == null ? '' : String(settings.value.revLimit)
    return
  }
  if (value !== (settings.value?.revLimit ?? null)) await patch({ revLimit: value })
}

async function togglePet(): Promise<void> {
  const db = app.db.value
  if (!db || !pet.value || busy.value) return
  busy.value = true
  try {
    pet.value = await updatePetSettings(db, { petEnabled: !pet.value.petEnabled })
    notify(pet.value.petEnabled ? '已开启宠物' : '已关闭宠物')
  } catch (e) {
    fail(e)
  } finally {
    busy.value = false
  }
}

function back(): void {
  router.push({ name: 'words' })
}

onMounted(load)
</script>

<template>
  <section class="screen">
    <!-- D-122 决策 2：背词设置用 lightbar（原型 data-screen="word-settings"），
         .hero--settings 只属于「我的」页；此处不用 hero 整图。 -->
    <div class="lightbar">
      <div class="topbar">
        <button class="iconbtn iconbtn--plain" type="button" aria-label="返回" @click="back">
          <UIcon name="i-ph-caret-right" class="rotate-180" />
        </button>
        <div class="topbar__title">背词设置</div>
      </div>
    </div>

    <div v-if="loading" class="content">
      <div class="stack" role="status" aria-live="polite" aria-busy="true">
        <div v-for="i in 4" :key="i" class="skeleton" />
        <p class="meta">正在读取设置…</p>
      </div>
    </div>

    <!-- D-122 决策 2：顶栏改 lightbar 后去掉 content--float（margin-top:-20px 是给 hero
         上浮卡片用的，lightbar 页保留会把首块压进顶栏）；content--split 仅横屏两栏，
         属 §3.3 允许的生产扩展，其余 lightbar 页（PackPage/ResultPage）同样口径。 -->
    <div v-else class="content content--split content--col-b-plain content--col-b">
      <div class="col-a">
        <!-- D-122：原型 word-settings 首卡为纯 card（jade-v3.html:1239），不用 card--tint -->
        <section class="card">
          <span class="card__title">作用范围</span>
          <p class="meta">选择这次修改是全局生效，还是只作用于当前词库。</p>
          <div class="segmented segmented--full">
            <button
              type="button"
              :class="{ 'is-on': scope === 'global' }"
              :aria-pressed="scope === 'global'"
              @click="scope = 'global'"
            >
              全局
            </button>
            <button
              type="button"
              :class="{ 'is-on': scope === 'pack' }"
              :aria-pressed="scope === 'pack'"
              @click="scope = 'pack'"
            >
              仅当前词库
            </button>
          </div>
          <p class="meta">
            当前词库：{{ packName }}
            <span v-if="packOverrideCount">· 已单独设置 {{ packOverrideCount }} 关</span>
          </p>
          <div v-if="scope === 'pack'" class="row">
            <button
              class="btn btn--secondary btn--sm"
              type="button"
              :disabled="!packId || busy"
              @click="resetPackLayer"
            >
              恢复跟随全局
            </button>
            <button class="btn btn--secondary btn--sm" type="button" @click="router.push({ name: 'packs' })">
              切换词库
            </button>
          </div>
          <div v-else-if="!packId" class="banner banner--warn" role="status">
            还没有安装词库，先到词库商店选一个。
          </div>
        </section>

        <section class="card">
          <span class="card__title">关卡与顺序</span>
          <p class="meta">识别关必开；关闭的关卡不会出现在学习流程里。</p>
          <div class="row">
            <button
              v-for="item in PRESETS"
              :key="item.id"
              type="button"
              class="chip chip--outline"
              @click="preset(item.id)"
            >
              {{ item.label }}
            </button>
          </div>

          <div v-for="gate in GATES" :key="gate.id" class="row row--between">
            <span class="row">
              <UIcon :name="gate.icon" />
              <span>
                <span>{{ gate.label }}</span>
                <span class="meta">{{ gate.hint }}</span>
              </span>
            </span>
            <button
              type="button"
              class="switch"
              :class="{ 'is-on': effective(gate.id) === 'on' }"
              :aria-pressed="effective(gate.id) === 'on'"
              :aria-label="`${gate.label}关卡开关`"
              :disabled="gate.id === 'recognition' || busy"
              @click="toggleGate(gate.id)"
            />
          </div>

          <p class="meta">顺序（从上到下）</p>
          <div
            v-for="(gate, index) in settings?.stepOrder ?? []"
            :key="gate"
            class="row row--between"
          >
            <span>{{ index + 1 }} · {{ GATES.find((item) => item.id === gate)?.label ?? gate }}</span>
            <span class="row">
              <button
                class="iconbtn"
                type="button"
                :aria-label="`上移 ${GATES.find((item) => item.id === gate)?.label ?? gate}`"
                :disabled="index === 0 || busy"
                @click="move(index, -1)"
              >
                <UIcon name="i-ph-arrow-up" />
              </button>
              <button
                class="iconbtn"
                type="button"
                :aria-label="`下移 ${GATES.find((item) => item.id === gate)?.label ?? gate}`"
                :disabled="index === (settings?.stepOrder.length ?? 0) - 1 || busy"
                @click="move(index, 1)"
              >
                <UIcon name="i-ph-arrow-down" />
              </button>
            </span>
          </div>
        </section>

        <section class="card">
          <span class="card__title">拼写与发音</span>
          <p class="meta">默认拼写方式（学习中仍可临时切换）。</p>
          <div class="segmented segmented--full">
            <button
              v-for="mode in SPELL_MODES"
              :key="mode.id"
              type="button"
              :class="{ 'is-on': settings?.spellMode === mode.id }"
              :aria-pressed="settings?.spellMode === mode.id"
              @click="patch({ spellMode: mode.id })"
            >
              {{ mode.label }}
            </button>
          </div>

          <div class="row row--between">
            <span>自动发音</span>
            <button
              type="button"
              class="switch"
              :class="{ 'is-on': settings?.autoSpeak }"
              :aria-pressed="Boolean(settings?.autoSpeak)"
              aria-label="自动发音开关"
              :disabled="busy"
              @click="patch({ autoSpeak: !settings?.autoSpeak })"
            />
          </div>

          <p class="meta">识别关进入时自动播放单词发音，帮助建立音—形—义联系；词卡关不再自动播单词音，例句音可点按钮听。</p>

          <p class="meta">字号</p>
          <div class="segmented segmented--full">
            <button
              v-for="size in FONT_SIZES"
              :key="size.id"
              type="button"
              :class="{ 'is-on': settings?.fontSize === size.id }"
              :aria-pressed="settings?.fontSize === size.id"
              @click="patch({ fontSize: size.id })"
            >
              {{ size.label }}
            </button>
          </div>
        </section>

        <section class="card">
          <span class="card__title">每日额度</span>
          <div class="row row--between">
            <span>每天新词</span>
            <input
              class="input--num"
              type="number"
              inputmode="numeric"
              min="1"
              step="1"
              :value="settings?.wordPerDay"
              aria-label="每天新词数量，可手动填写，不限最高"
              :disabled="busy"
              @change="commitQuota"
              @keyup.enter="commitQuota"
            />
          </div>
          <div class="row">
            <button
              v-for="n in QUOTA_OPTIONS"
              :key="n"
              type="button"
              class="chip chip--outline"
              :class="{ 'is-on': settings?.wordPerDay === n }"
              :aria-pressed="settings?.wordPerDay === n"
              @click="patch({ wordPerDay: n })"
            >
              {{ n }}
            </button>
          </div>
          <div class="row row--between">
            <span>每次复习上限</span>
            <input
              class="input--num"
              type="number"
              inputmode="numeric"
              min="1"
              step="1"
              placeholder="不限"
              :value="settings?.revLimit ?? ''"
              aria-label="每次复习上限，可手动填写，留空表示不限"
              :disabled="busy"
              @change="commitRevLimit"
              @keyup.enter="commitRevLimit"
            />
          </div>
          <div class="row">
            <button
              v-for="option in REV_OPTIONS"
              :key="option.label"
              type="button"
              class="chip chip--outline"
              :class="{ 'is-on': settings?.revLimit === option.value }"
              :aria-pressed="settings?.revLimit === option.value"
              @click="patch({ revLimit: option.value })"
            >
              {{ option.label }}
            </button>
          </div>
          <p class="meta">预设只是快捷选项，也可以直接填写任意正整数，不限最高；复习上限留空表示不限。</p>
        </section>

        <section class="card">
          <div class="row row--between">
            <span>
              <span class="card__title">宠物</span>
              <span class="meta">关闭后只保留学习记录，不显示奖励页宠物。</span>
            </span>
            <button
              type="button"
              class="switch"
              :class="{ 'is-on': pet?.petEnabled }"
              :aria-pressed="Boolean(pet?.petEnabled)"
              aria-label="宠物开关"
              :disabled="busy"
              @click="togglePet"
            />
          </div>
        </section>

        <div v-if="message" class="banner banner--ok" role="status">
          <UIcon name="i-ph-check-circle-fill" />
          <span>{{ message }}</span>
        </div>
        <div v-if="error" class="banner banner--error" role="alert">
          <UIcon name="i-ph-warning-circle-fill" />
          <span>{{ error }}</span>
        </div>
      </div>

      <div class="col-b">
        <section class="card list">
          <button class="list__item" type="button" @click="router.push({ name: 'packs' })">
            <span class="tileicon tileicon--sky"><UIcon name="i-ph-package-fill" /></span>
            <span class="grow">词库商店</span>
            <UIcon name="i-ph-caret-right" />
          </button>
          <button class="list__item" type="button" @click="router.push({ name: 'vocab' })">
            <span class="tileicon tileicon--violet"><UIcon name="i-ph-book-open-fill" /></span>
            <span class="grow">词汇表</span>
            <UIcon name="i-ph-caret-right" />
          </button>
          <button class="list__item" type="button" @click="router.push({ name: 'wrongbook' })">
            <span class="tileicon tileicon--amber"><UIcon name="i-ph-warning-circle-fill" /></span>
            <span class="grow">错题本</span>
            <UIcon name="i-ph-caret-right" />
          </button>
        </section>

        <section class="card">
          <span class="card__title">设置如何生效</span>
          <p class="meta">
            优先级：任务内临时修改 &gt; 当前词库 &gt; 全局 &gt; 出厂默认。任务内修改只在本次学习有效，
            下一个词自动回到这里的设置。
          </p>
        </section>
      </div>
    </div>
  </section>
</template>
