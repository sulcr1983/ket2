/**
 * 发布门禁的纯判定逻辑（D-259）。
 *
 * 与网络、文件系统解耦，便于单测：传入本地版本、changelog 条目与线上版本即可判定。
 */

export function compareVersion(a, b) {
  const pa = String(a ?? '')
    .split('.')
    .map((part) => Number(part) || 0)
  const pb = String(b ?? '')
    .split('.')
    .map((part) => Number(part) || 0)
  for (let i = 0; i < 3; i += 1) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0)
    if (diff !== 0) return diff
  }
  return 0
}

const VERSION_RE = /^\d+\.\d+\.\d+$/

function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  return !Number.isNaN(Date.parse(`${value}T00:00:00Z`))
}

/**
 * @param {object} input
 * @param {string} input.localVersion 本地 package.json 版本
 * @param {Array<{version:string,date:string,title:string,items:string[]}>} input.entries APP_CHANGELOG
 * @param {string} [input.remoteVersion] 线上 /content/changelog.json 顶部版本
 * @param {string} [input.remoteDate] 线上顶部日期
 * @returns {{ ok: boolean, errors: string[] }}
 */
export function validateRelease({ localVersion, entries, remoteVersion, remoteDate }) {
  const errors = []
  const local = String(localVersion ?? '')
  const remote = String(remoteVersion ?? '')

  if (!VERSION_RE.test(local)) errors.push(`本地 package.json 版本格式不对：${local || '空'}`)

  const latest = Array.isArray(entries) && entries.length > 0 ? entries[0] : null
  if (!latest) {
    errors.push('APP_CHANGELOG 为空：必须在 src/shell/changelog.ts 顶部写本次部署的更新记录')
  } else {
    if (latest.version !== local) {
      errors.push(
        `APP_CHANGELOG 顶部版本 v${latest.version || '空'} 与 package.json v${local} 不一致：必须先升版本并写对应更新记录`,
      )
    }
    if (!String(latest.title ?? '').trim()) {
      errors.push('APP_CHANGELOG 顶部条目缺少标题')
    }
    const validItems = Array.isArray(latest.items)
      ? latest.items.filter((item) => String(item ?? '').trim().length > 0)
      : []
    if (validItems.length === 0) {
      errors.push('APP_CHANGELOG 顶部条目至少要有一条非空的更新内容')
    }
    if (!isValidDate(latest.date)) {
      errors.push(`APP_CHANGELOG 顶部条目的日期无效：${latest.date || '空'}（应为 YYYY-MM-DD）`)
    } else if (isValidDate(remoteDate) && latest.date < remoteDate) {
      errors.push(
        `APP_CHANGELOG 顶部条目日期 ${latest.date} 早于线上最新记录日期 ${remoteDate}：请确认新条目确实写在顶部`,
      )
    }
  }

  if (!VERSION_RE.test(remote)) {
    errors.push('未取得线上版本（必须访问生产 /content/changelog.json 才能确认本次是新版本；门禁 fail-closed）')
  } else if (VERSION_RE.test(local) && compareVersion(local, remote) <= 0) {
    errors.push(
      `本地版本 v${local} 未高于线上 v${remote}：每次部署都必须升级 package.json 版本，并在 src/shell/changelog.ts 顶部写该版本的更新记录`,
    )
  }

  return { ok: errors.length === 0, errors }
}
