<script setup lang="ts">
/**
 * 底部抽屉容器（spec 14 §3.9 / T-065）
 *
 * 只做三件事：Teleport 到 `.app`（层级受 `.app` 的定位与 overflow 约束）、
 * 渲染已登记的 `.sheet` / `.sheet__panel`、把 Esc 关闭与焦点归位交给 useSheet。
 *
 * 不写 scoped 样式（spec 14 §8.2 第 9 条）；页面只负责传入内容与按钮。
 */
import { computed } from 'vue'
import { useSheet } from '@/ui/composables/useSheet'

const props = withDefaults(
  defineProps<{
    open: boolean
    /** 读屏与抽屉标题，例如「卸载内容包」 */
    title: string
  }>(),
  {},
)

const emit = defineEmits<{ (e: 'update:open', value: boolean): void }>()

const isOpen = computed({
  get: () => props.open,
  set: (value: boolean) => emit('update:open', value),
})

const { setPanel } = useSheet(isOpen)

/** 点遮罩关闭；点面板内部不关闭 */
function onBackdrop(): void {
  isOpen.value = false
}
</script>

<template>
  <Teleport to=".app">
    <div class="sheet" :class="{ 'is-on': open }" @click.self="onBackdrop">
      <div
        :ref="setPanel"
        class="sheet__panel"
        role="dialog"
        aria-modal="true"
        :aria-label="title"
        tabindex="-1"
      >
        <slot />
      </div>
    </div>
  </Teleport>
</template>
