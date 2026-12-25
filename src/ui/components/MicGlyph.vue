<script setup lang="ts">
/** 麦克风图标：与 SpeakerGlyph 同风格（实心主体 + 圆头线条），颜色随 currentColor。 */
</script>

<template>
  <svg class="mic-glyph" viewBox="0 0 48 48" fill="none" aria-hidden="true" focusable="false">
    <rect x="16.5" y="4.5" width="15" height="24" rx="7.5" fill="currentColor" />
    <rect x="19.6" y="8" width="4" height="12" rx="2" fill="currentColor" opacity=".28" />
    <path
      d="M10.5 22.5v1.6c0 7 5.6 12.7 12.6 13.3h1.8c7-.6 12.6-6.3 12.6-13.3v-1.6"
      stroke="currentColor"
      stroke-width="3.4"
      stroke-linecap="round"
    />
    <path d="M24 37.5V43" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" />
    <path d="M16.5 43.2h15" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" />
  </svg>
</template>
