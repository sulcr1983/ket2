/**
 * 音频资源根地址（D-257）。
 *
 * 生产：音频托管在 Cloudflare R2（公共桶 / 自定义域），构建时通过 VITE_AUDIO_BASE 注入，
 * 例如 https://audio.xxx（末尾不带斜杠）。
 * 未配置时回退到站内 `/content/audio`，方便本地开发与测试。
 */
const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env || {}
const raw = env.VITE_AUDIO_BASE && env.VITE_AUDIO_BASE.trim() ? env.VITE_AUDIO_BASE.trim() : '/content/audio'
export const AUDIO_BASE = raw.replace(/\/+$/, '')
