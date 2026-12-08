<script setup lang="ts">
import AppBar from '@/ui/components/AppBar.vue'
</script>

<template>
  <div class="page">
    <AppBar :back="true" title="Part 列表" />
    <div class="page__body">
      <p class="placeholder">Part 列表 · 待实现</p>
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

.placeholder {
  margin: 0;
  color: var(--color-text-subtle);
  font-size: var(--fs-meta);
}
</style>
