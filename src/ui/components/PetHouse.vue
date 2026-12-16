<script setup lang="ts">
/**
 * 宠物小屋（T-105 / D-209 / spec 09 §3.4）。
 *
 * 门槛式解锁、不扣减：星星解锁装饰（可装扮 / 取下），能量解锁动作与表情（点一下表演）。
 * 样式全部来自 `src/ui/components.css`，本组件不写 scoped（spec 14 §8.2 第 9 条）。
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useApp } from '@/ui/composables/useApp'
import { userText } from '@/ui/composables/errorText'
import {
  applyPetUnlocks,
  equipPetItem,
  getPetShop,
  type PetShop,
  type PetShopItem,
} from '@/services/pet/unlocks'

const emit = defineEmits<{ changed: [] }>()

const app = useApp()

const shop = ref<PetShop>()
const busy = ref(false)
const message = ref('')
const error = ref('')
const playing = ref<PetShopItem>()
let timer: ReturnType<typeof setTimeout> | undefined

const decos = computed(() => shop.value?.items.filter((item) => item.kind === 'deco') ?? [])
const acts = computed(() => shop.value?.items.filter((item) => item.kind === 'act') ?? [])
const equipped = computed(() => decos.value.find((item) => item.equipped))
const image = computed(() =>
  playing.value ? '/assets/generated/lumi-win-120@2x.webp' : '/assets/generated/lumi-idle@2x.webp',
)

async function load(): Promise<void> {
  const db = app.db.value
  if (!db) return
  await applyPetUnlocks(db)
  shop.value = await getPetShop(db)
}

async function toggleDeco(item: PetShopItem): Promise<void> {
  const db = app.db.value
  if (!db || busy.value) return
  if (!item.unlocked) {
    message.value = `还差 ${item.missing} 颗星才能解锁「${item.label}」。`
    return
  }
  busy.value = true
  error.value = ''
  try {
    await equipPetItem(db, item.equipped ? null : item.id)
    message.value = item.equipped ? `已取下「${item.label}」。` : `Lumi 戴上了「${item.label}」。`
    await load()
    emit('changed')
  } catch (e) {
    error.value = userText(e, '装扮没换成功，再试一次。')
  } finally {
    busy.value = false
  }
}

function play(item: PetShopItem): void {
  if (!item.unlocked) {
    message.value = `能量到 ${item.threshold} 才能解锁「${item.label}」。`
    return
  }
  playing.value = item
  message.value = item.phrase ?? ''
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => {
    playing.value = undefined
  }, 2200)
}

onMounted(() => {
  void load()
})

onBeforeUnmount(() => {
  if (timer) clearTimeout(timer)
})
</script>

<template>
  <section class="pet-house">
    <div class="pet-house__stage">
      <img class="pet__img pet__img--lg" :src="image" alt="宠物 Lumi" width="120" height="120" loading="lazy" decoding="async" />
      <span
        v-if="equipped"
        class="pet-house__badge"
        :class="`pet-house__badge--${equipped.tone ?? 'mint'}`"
        :aria-label="`已装扮：${equipped.label}`"
      >
        <UIcon :name="equipped.icon" />
      </span>
    </div>
    <p class="meta">
      星星 {{ shop?.totalStars ?? 0 }} · 能量 {{ Math.round(shop?.energy ?? 0) }}/100 · 星星解锁装饰，能量解锁动作；解锁后永久保留。
    </p>

    <p class="meta">装饰</p>
    <div class="row row--wrap">
      <button
        v-for="item in decos"
        :key="item.id"
        type="button"
        class="chip chip--outline"
        :class="{ 'is-on': item.equipped }"
        :disabled="busy"
        @click="toggleDeco(item)"
      >
        <UIcon :name="item.icon" />
        {{ item.label }}<template v-if="!item.unlocked"> · {{ item.threshold }} 星</template>
      </button>
    </div>

    <p class="meta">动作与表情</p>
    <div class="row row--wrap">
      <button
        v-for="item in acts"
        :key="item.id"
        type="button"
        class="chip chip--outline"
        :class="{ 'is-on': playing?.id === item.id }"
        @click="play(item)"
      >
        <UIcon :name="item.icon" />
        {{ item.label }}<template v-if="!item.unlocked"> · 能量 {{ item.threshold }}</template>
      </button>
    </div>

    <p v-if="message" class="banner banner--ok" role="status">{{ message }}</p>
    <p v-if="error" class="banner banner--error" role="alert">{{ error }}</p>
  </section>
</template>
