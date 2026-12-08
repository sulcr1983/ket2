<script setup lang="ts">
/**
 * 应用外壳（spec 12 §3.1）
 * - 顶层页面（home/words/stats）：显示底部导航
 * - 学习会话 / 详情等沉浸页：隐藏底栏，走页面自己的顶栏
 */
import { computed } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import AppTabbar from '@/ui/components/AppTabbar.vue'

/** 显示底部导航的顶层页面 */
const TAB_ROUTES = new Set(['home', 'words', 'stats'])

const route = useRoute()
const showTabbar = computed(() => TAB_ROUTES.has(String(route.name ?? '')))
</script>

<template>
  <div class="app-shell">
    <main class="app-main">
      <RouterView v-slot="{ Component }">
        <component :is="Component" />
      </RouterView>
    </main>
    <AppTabbar v-if="showTabbar" />
  </div>
</template>

<style scoped>
.app-shell {
  display: flex;
  flex-direction: column;
  min-height: 100dvh;
  background: var(--color-bg);
}

.app-main {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
}
</style>
