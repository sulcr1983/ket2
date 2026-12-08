<script setup lang="ts">
/**
 * 奖励页（spec 12 / spec 14 §4.2「奖励页」/ 契约 §9.2）
 *
 * 硬规则（spec 14 §4.2、验收清单第 8 条）：
 * - 不播放动画
 * - 不自动跳转
 * - 关闭后不提供重新查看入口（离开即清空单例）
 *
 * 数据来源：结果页结算后写入 `setLastReward()`；
 * 页面本身不再调用 settleSession，避免重复结算语义（虽然服务端 opId 幂等）。
 */
import { computed, onBeforeUnmount, ref } from 'vue'
import { useRouter } from 'vue-router'
import AppBar from '@/ui/components/AppBar.vue'
import AppStateView from '@/ui/components/AppStateView.vue'
import { getPetView, type PetView } from '@/services/pet/read'
import { useApp } from '@/ui/composables/useApp'
import { useLastReward } from '@/ui/composables/useLearningSession'

const app = useApp()
const router = useRouter()
const last = useLastReward()

const reward = ref(last.reward.value)
const pet = ref<PetView>()

const stars = computed(() => Math.max(0, Math.min(3, reward.value?.stars ?? 0)))
const starText = computed(() => '★'.repeat(stars.value) + '☆'.repeat(3 - stars.value))

const performanceText = computed(() => {
  const r = reward.value
  if (!r) return ''
  if (r.stars >= 3) return '太棒了，几乎全对！'
  if (r.stars === 2) return '不错，继续保持。'
  return '再练一练会更好。'
})

const energyText = computed(() => {
  const d = reward.value?.energyDelta ?? 0
  return d >= 0 ? `能量 +${d}` : `能量 ${d}`
})

async function loadPet(): Promise<void> {
  const db = app.db.value
  if (!db) return
  pet.value = await getPetView(db).catch(() => undefined)
}

void loadPet()

/** 离开即清空，保证「关闭后不提供重看入口」 */
onBeforeUnmount(() => {
  last.set(undefined)
})

function goNext(): void {
  const r = reward.value
  if (!r) return
  if (r.partCompleted) {
    router.replace({ name: 'parts', params: { packId: r.packId } })
    return
  }
  router.replace({ name: 'packs' })
}

function goBack(): void {
  router.replace({ name: 'words' })
}
</script>

<template>
  <div class="page">
    <AppBar :back="true" title="奖励" />

    <div class="page__body">
      <AppStateView
        v-if="!reward"
        tone="empty"
        title="没有可以领取的奖励"
        text="奖励只在学习结束时显示一次，关闭后不会重复出现。"
        action-label="回到背单词"
        @action="goBack"
      />

      <template v-else>
        <section class="panel" aria-labelledby="reward-title">
          <p class="panel__stars" aria-hidden="true">{{ starText }}</p>
          <h1 id="reward-title" class="panel__title">{{ performanceText }}</h1>

          <div class="chips">
            <span class="chip chip--gold">{{ energyText }}</span>
            <span v-if="pet?.enabled && pet.state" class="chip chip--mint">
              宠物能量 {{ pet.state.energy }}
            </span>
            <span class="chip chip--violet">连签 {{ reward.dayStreak }} 天</span>
          </div>

          <div class="performance">
            <div class="performance__row">
              <span>本次完成</span>
              <strong>{{ reward.completed }}</strong>
            </div>
            <div class="performance__row">
              <span>正确率</span>
              <strong>{{ reward.completed === 0 ? '—' : `${Math.round(reward.accuracy * 100)}%` }}</strong>
            </div>
          </div>
        </section>

        <div class="actions">
          <button class="btn btn--primary" type="button" @click="goNext">
            {{ reward.partCompleted ? '继续下一项' : '返回内容包' }}
          </button>
          <button class="btn" type="button" @click="goBack">回到背单词</button>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
}

.page__body {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  flex: 1 1 auto;
  padding: var(--space-4) var(--page-pad);
}

.panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-5) var(--space-4);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-card);
  background: var(--color-surface);
  text-align: center;
}

/* 奖励页不播放动画：这里只做静态展示（spec 14 §4.2） */
.panel__stars {
  margin: 0;
  font-size: var(--fs-title);
  letter-spacing: 0.2em;
  color: var(--color-accent-amber-strong, var(--color-accent-amber));
}

.panel__title {
  margin: 0;
  font-size: var(--fs-title);
  font-weight: var(--fw-bold);
  color: var(--color-text);
}

.chips {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--space-2);
}

.chip {
  padding: var(--space-1) var(--space-3);
  border-radius: var(--radius-pill);
  font-size: var(--fs-meta);
  font-weight: var(--fw-bold);
  color: var(--color-text);
}

.chip--gold {
  background: var(--color-accent-amber-container);
}

.chip--mint {
  background: var(--color-accent-mint-container);
}

.chip--violet {
  background: var(--color-accent-violet-container);
}

.performance {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  width: 100%;
  margin-top: var(--space-2);
}

.performance__row {
  display: flex;
  justify-content: space-between;
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-row);
  background: var(--color-surface-muted);
  font-size: var(--fs-body);
  color: var(--color-text);
}

.actions {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin-top: auto;
  padding-top: var(--space-3);
}

.btn {
  min-height: var(--tap-min);
  padding: 0 var(--space-4);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-pill);
  background: var(--color-surface);
  color: var(--color-text);
  font-size: var(--fs-body);
  font-weight: var(--fw-bold);
  cursor: pointer;
}

.btn--primary {
  border-color: transparent;
  background: var(--color-primary);
  color: var(--color-on-primary);
}

.btn:active {
  transform: scale(0.98);
}
</style>
