<script setup lang="ts">
/**
 * 统计图表（D-246）：Chart.js 4 按需注册，**仅统计页使用**。
 * 只注册柱状/堆叠所需的控制器与坐标轴，不引入 `chart.js/auto`。
 * 样式沿用设计令牌（`--color-*`），容器高度由 props 控制。
 */
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  Legend,
  LinearScale,
  Tooltip,
  type ChartData,
  type ChartOptions,
} from 'chart.js'

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip, Legend)

export interface StatsChartDataset {
  label: string
  data: number[]
  /** 设计令牌名（如 `primary` / `mint`）或直接的颜色值。 */
  color: string
  stack?: string
  hidden?: boolean
}

const props = withDefaults(
  defineProps<{
    labels: string[]
    datasets: StatsChartDataset[]
    stacked?: boolean
    chartLabel: string
    height?: number
    legend?: boolean
    yMax?: number
  }>(),
  { stacked: false, height: 160, legend: false },
)

const FALLBACK: Record<string, string> = {
  primary: '#0d3b2e',
  mint: '#8fd3c1',
  amber: '#f2b84b',
  coral: '#f08a6c',
  sky: '#6fb3e0',
  violet: '#9b8bd6',
}

function resolveColor(token: string): string {
  if (token.startsWith('#')) return token
  const varName = token.startsWith('--') ? token : `--color-${token}`
  const value =
    typeof window !== 'undefined'
      ? getComputedStyle(document.documentElement).getPropertyValue(varName).trim()
      : ''
  return value || FALLBACK[token.replace('--color-', '')] || FALLBACK.primary
}

const canvas = ref<HTMLCanvasElement>()
let chart: Chart<'bar'> | undefined

function buildData(): ChartData<'bar'> {
  return {
    labels: props.labels,
    datasets: props.datasets.map((dataset) => ({
      label: dataset.label,
      data: dataset.data,
      backgroundColor: resolveColor(dataset.color),
      stack: dataset.stack ?? (props.stacked ? 'total' : undefined),
      borderRadius: 3,
      maxBarThickness: 22,
      hidden: dataset.hidden === true,
    })),
  }
}

function buildOptions(): ChartOptions<'bar'> {
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    devicePixelRatio: typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1,
    plugins: {
      legend: {
        display: props.legend,
        position: 'bottom',
        labels: { boxWidth: 10, boxHeight: 10, font: { size: 11 } },
      },
      tooltip: { mode: 'index', intersect: false },
    },
    scales: {
      x: {
        stacked: props.stacked,
        grid: { display: false },
        ticks: { maxRotation: 0, autoSkip: true, font: { size: 10 } },
      },
      y: {
        stacked: props.stacked,
        beginAtZero: true,
        suggestedMax: props.yMax,
        grid: { color: 'rgba(0, 0, 0, 0.06)' },
        ticks: { precision: 0, font: { size: 10 } },
      },
    },
  }
}

function render(): void {
  const el = canvas.value
  if (!el) return
  if (chart) {
    chart.data = buildData()
    chart.options = buildOptions()
    chart.update('none')
    return
  }
  chart = new Chart(el, { type: 'bar', data: buildData(), options: buildOptions() })
}

watch(
  () => [props.labels, props.datasets, props.stacked, props.legend, props.yMax],
  () => {
    void nextTick(render)
  },
  { deep: true },
)

onMounted(() => {
  render()
})

onBeforeUnmount(() => {
  chart?.destroy()
  chart = undefined
})
</script>

<template>
  <div
    class="stats-chart"
    :style="{ '--stats-chart-h': `${height}px` }"
    role="img"
    :aria-label="chartLabel"
  >
    <canvas ref="canvas" />
  </div>
</template>
