<script setup lang="ts">
/**
 * 学习壳（原型 jade-v3.html `.learnbar / .learn-main / .learn-wrap / .learn-col / .learn-foot`）
 *
 * 结构**直接采用原型**，样式全部来自 `src/ui/components.css`（原型组件层），
 * 本组件不写 scoped 样式（spec 14 §8.2 第 9 条：禁止重写组件层已有的类）。
 *
 * 四关（识别/词卡/朗读/拼写）共用，避免各写一套头部与底栏。
 * 业务按钮统一用 `.btn`（D-117：UButton 不再承载业务按钮）；
 * 尺寸/圆角来自 `components.css`，不再依赖 Nuxt 主题变体。
 */
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useLearningSession, setLastOutcome } from '@/ui/composables/useLearningSession'
import { useApp } from '@/ui/composables/useApp'
import { userText } from '@/ui/composables/errorText'

const props = withDefaults(
  defineProps<{
    /** 当前第几个词（1 起） */
    index: number
    total: number
    /** 关卡名（识别 / 词卡 / 朗读 / 拼写） */
    stage: string
    /** 是否显示跳过按钮 */
    canSkip?: boolean
    /** 主按钮文案；为空则不显示主按钮 */
    primaryLabel?: string
    /** 主按钮 loading / 禁用 */
    primaryBusy?: boolean
    primaryDisabled?: boolean
    /** 顶栏右侧额外操作（如切换题型） */
    rightIcon?: string
    rightLabel?: string
    /** 横屏右侧步骤提示栏（词卡 / 朗读等页内容重复时关闭） */
    showAside?: boolean
  }>(),
  {
    canSkip: true,
    primaryLabel: '',
    primaryBusy: false,
    primaryDisabled: false,
    rightIcon: '',
    rightLabel: '',
    showAside: true,
  },
)

const emit = defineEmits<{
  (e: 'exit'): void
  (e: 'skip'): void
  (e: 'primary'): void
  (e: 'right'): void
}>()

/** 进度百分比（原型用 --p 数据变量，不写死宽度） */
const pct = computed(() => {
  if (props.total <= 0) return 0
  return Math.min(100, Math.round((props.index / props.total) * 100))
})

const countText = computed(() =>
  props.total > 0 ? `第 ${props.index} / ${props.total} 词` : '准备中',
)

/** 横屏 learn-rail 的本轮统计（原型 aside.learn-rail） */
const session = useLearningSession()
const app = useApp()
const router = useRouter()
const adjustingQuota = ref(false)
const quotaNote = ref('')
const quotaError = ref('')
const isNewSession = computed(() => session.plan.value?.kind === 'new')

/** 任务内增减额度（spec 01 §5.2）：只对 new 会话可见。 */
async function changeQuota(delta: number): Promise<void> {
  const db = app.db.value
  const current = session.wordPerDay.value
  if (!db || typeof current !== 'number' || adjustingQuota.value) return
  adjustingQuota.value = true
  quotaNote.value = ''
  quotaError.value = ''
  try {
    const result = await session.adjustQuota(db, app.deviceId.value, current + delta)
    quotaNote.value = result.note ?? ''
    if (result.outcome) {
      setLastOutcome(result.outcome)
      await router.replace({ name: 'result' })
    }
  } catch (e) {
    quotaError.value = userText(e, '调整额度失败')
  } finally {
    adjustingQuota.value = false
  }
}
</script>

<template>
  <section class="screen">
    <header class="learnbar">
      <button
        class="iconbtn iconbtn--plain"
        type="button"
        aria-label="退出学习"
        @click="emit('exit')"
      >
        <UIcon name="i-ph-x" />
      </button>

      <div class="learnbar__mid">
        <span class="learnbar__count">{{ countText }}</span>
        <div class="progress">
          <span class="progress__fill" :style="{ '--p': pct + '%' }" />
        </div>
      </div>

      <span class="chip chip--mint" title="当前关卡">{{ stage }}关</span>

      <button
        v-if="rightIcon"
        class="iconbtn iconbtn--plain"
        type="button"
        :aria-label="rightLabel || '切换'"
        @click="emit('right')"
      >
        <UIcon :name="rightIcon" />
      </button>
    </header>

    <div class="learn-main">
      <div class="learn-wrap">
        <aside class="learn-rail card">
          <span class="card__title">本轮</span>
          <div class="stat stat--mint">
            <div class="stat__value">{{ total }}</div>
            <div class="stat__label">个词</div>
          </div>
          <div class="stat stat--sky">
            <div class="stat__value">{{ session.completedCount.value }}</div>
            <div class="stat__label">已完成</div>
          </div>
          <div class="stat stat--amber">
            <div class="stat__value">{{ session.skippedCount.value }}</div>
            <div class="stat__label">已跳过</div>
          </div>
        </aside>
        <div class="learn-col">
          <div v-if="isNewSession && session.plan.value" class="row row--between row--wrap">
            <span class="meta">
              今日新词 剩余 {{ session.remainingQuota.value ?? 0 }} / 目标
              {{ session.wordPerDay.value ?? 0 }}
            </span>
            <span class="row">
              <button
                class="btn btn--secondary btn--sm"
                type="button"
                aria-label="减少今日新词额度"
                :disabled="adjustingQuota || (session.wordPerDay.value ?? 0) <= 1"
                @click="changeQuota(-1)"
              >
                今日新词 −1
              </button>
              <button
                class="btn btn--secondary btn--sm"
                type="button"
                aria-label="增加今日新词额度"
                :disabled="adjustingQuota"
                @click="changeQuota(1)"
              >
                今日新词 +1
              </button>
            </span>
          </div>
          <p v-if="quotaNote" class="meta" role="status">{{ quotaNote }}</p>
          <p v-if="quotaError" class="meta" role="alert">{{ quotaError }}</p>
          <slot />
        </div>

        <!-- 横屏专用步骤辅助栏：竖屏隐藏；横屏提供本题操作说明，不重复本轮数字 -->
        <aside v-if="showAside" class="col-b--detail" aria-label="横屏操作辅助">
          <section class="card card--tint">
            <p class="section-title">{{ stage }}关</p>
            <p class="card__title">按步完成</p>
            <p class="meta">听发音、看提示、按顺序作答；不确定可以先跳过，稍后进错题本。</p>
          </section>
          <section class="card">
            <p class="section-title">操作提示</p>
            <p class="meta">点已填字母可退回。切换拼写方式在右上角，属于本词设置。</p>
          </section>
        </aside>
      </div>
    </div>

    <footer class="learn-foot">
      <button
        v-if="canSkip"
        class="btn btn--ghost"
        type="button"
        aria-describedby="learn-skip-hint"
        @click="emit('skip')"
      >
        跳过
      </button>
      <!-- 跳过会写错题本，这条后果必须在按钮上可被读屏关联（T-065 自解释） -->
      <span id="learn-skip-hint" class="sr-only">
        跳过会把这个词放进错题本，先不算答错；不影响本次进度。
      </span>
      <button
        v-if="primaryLabel"
        class="btn btn--primary btn--block"
        :class="{ 'is-loading': primaryBusy }"
        type="button"
        :disabled="primaryDisabled || primaryBusy"
        @click="emit('primary')"
      >
        {{ primaryBusy ? '处理中…' : primaryLabel }}
      </button>
    </footer>
  </section>
</template>
