<script setup lang="ts">
/**
 * 页面头部 Hero（spec 12 §3 / 原型 .hero + .hero--img）
 *
 * 原型里首页/背单词/统计/我的/词库商店的头部都是同一个结构：
 *   深色渐变底 + 大图背景 + 左深右浅遮罩（保证文字可读）+ 底部大圆角
 *
 * 背景图取 assets/generated 的原图（1024~1536px），
 * 因为它是大面积铺底（cover），不是小图标，不能用小尺寸派生图。
 */
import { computed } from 'vue'
import { useRouter } from 'vue-router'

const props = withDefaults(
  defineProps<{
    /** 背景图名（对应 assets/generated/<image>@2x.webp）；不传则只用渐变 */
    image?: 'home' | 'store' | 'words' | 'stats' | 'settings' | 'reward' | ''
    title?: string
    subtitle?: string
    /** 返回目标路由名；不传则不显示返回 */
    back?: string
    /** 紧凑高度（背单词页用） */
    compact?: boolean
  }>(),
  { image: '', title: '', subtitle: '', back: '', compact: false },
)

const router = useRouter()

const bgStyle = computed(() => {
  if (!props.image) return undefined
  return {
    backgroundImage: [
      // 左深右浅遮罩：保证左侧标题与右侧插画都不糊
      'linear-gradient(90deg, var(--color-overlay-strong) 0%, var(--color-overlay-medium) 45%, var(--color-overlay-subtle) 100%)',
      `url("/assets/generated/${props.image}@2x.webp")`,
    ].join(', '),
  }
})

function goBack() {
  router.push({ name: props.back })
}
</script>

<template>
  <header class="hero" :class="{ 'hero--img': Boolean(image), 'hero--compact': compact }" :style="bgStyle">
    <div class="hero__bar">
      <UButton
        v-if="back"
        color="neutral"
        variant="ghost"
        square
        aria-label="返回"
        icon="i-ph-caret-left"
        class="hero__back"
        @click="goBack"
      />
      <span v-if="title" class="hero__title">{{ title }}</span>
      <slot name="actions" />
    </div>

    <p v-if="subtitle" class="hero__sub">{{ subtitle }}</p>

    <slot />
  </header>
</template>

<style scoped>
.hero {
  position: relative;
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: calc(var(--space-3) + env(safe-area-inset-top, 0px)) var(--page-pad) var(--space-6);
  color: var(--color-on-primary);
  /* 基础渐变（无图时也好看）：径向薄荷光晕 + 主色到 brand-500 的斜向渐变 */
  background:
    radial-gradient(120% 90% at 88% 0%, var(--color-on-dark-faint) 0%, transparent 60%),
    linear-gradient(158deg, var(--color-primary) 0%, var(--c-brand-500) 100%);
  border-radius: 0 0 var(--radius-hero) var(--radius-hero);
  overflow: hidden;
}

/* 有背景图时覆盖为「遮罩 + 图片」 */
.hero--img {
  background-size: cover;
  background-position: right center;
  background-repeat: no-repeat;
}

.hero--compact {
  padding-bottom: var(--space-4);
}

.hero__bar {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.hero__back {
  color: var(--color-on-primary);
}

.hero__title {
  font-size: var(--fs-h3);
  font-weight: var(--fw-bold);
  color: var(--color-on-primary);
  line-height: 1.25;
}

.hero__sub {
  margin: 0;
  font-size: var(--fs-meta);
  font-weight: var(--fw-semibold);
  color: var(--color-on-dark-base);
}
</style>
