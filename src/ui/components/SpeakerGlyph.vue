<script setup lang="ts">
/**
 * 识别关「听发音」喇叭图标（D-265）。
 *
 * 为什么不复用 Phosphor `speaker-high`：线条太细、形状单薄，在 44px 圆钮里显得小气，
 * 在 132px 大圆钮里放大后更明显。这里按系统设计规范自绘：
 * - 圆润的实心喇叭主体 + 两道圆头声波弧，视觉重量与圆形按钮匹配；
 * - 颜色继承 currentColor（`.audio` 已给 `--color-primary`），不写死颜色；
 * - 尺寸由 `.audio svg` / `.audio--lg svg` 的图标令牌控制，本组件不写宽高。
 */
</script>

<template>
  <svg class="speaker-glyph" viewBox="0 0 48 48" fill="none" aria-hidden="true" focusable="false">
    <path
      d="M6.8 18.4c0-1.5 1.2-2.7 2.7-2.7h5.1c.9 0 1.8-.3 2.5-.8l10.2-7.2c1.5-1 3.5 0 3.5 1.8v29c0 1.8-2 2.8-3.5 1.8l-10.2-7.2a4.2 4.2 0 0 0-2.5-.8h-5.1a2.7 2.7 0 0 1-2.7-2.7V18.4Z"
      fill="currentColor"
    />
    <path d="M35.2 17.6c2.9 3.5 2.9 9.3 0 12.8" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" />
    <path
      d="M40.6 12.2c5.5 6.6 5.5 17 0 23.6"
      stroke="currentColor"
      stroke-width="3.4"
      stroke-linecap="round"
      opacity=".5"
    />
  </svg>
</template>
