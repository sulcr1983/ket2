#!/usr/bin/env node
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path) => readFileSync(resolve(root, path), 'utf8')
const manifest = JSON.parse(read('docs/layout.manifest.json'))

const files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
  cwd: root,
  encoding: 'utf8',
})
  .split('\0')
  .filter(Boolean)
  .map((path) => path.replace(/\\/g, '/'))

const errors = []
const warnings = []
const allow = manifest.allow.map((pattern) => new RegExp(pattern))
const forbidden = manifest.forbidden.map((pattern) => new RegExp(pattern))

function fail(message) {
  errors.push(message)
}

function warn(message) {
  warnings.push(message)
}

for (const file of files) {
  const first = file.split('/')[0]
  if (!file.includes('/')) {
    if (!manifest.rootFiles.includes(file)) fail(`root file not allowed: ${file}`)
  } else if (!manifest.rootDirs.includes(first)) {
    fail(`root directory not allowed: ${first} (${file})`)
  }

  if (file !== '.env.example' && forbidden.some((pattern) => pattern.test(file))) {
    fail(`forbidden path is tracked: ${file}`)
  }

  if (!allow.some((pattern) => pattern.test(file))) {
    fail(`path not allowed by manifest: ${file}`)
  }
}

for (const file of manifest.required) {
  if (!files.includes(file) && !existsSync(resolve(root, file))) fail(`required file missing: ${file}`)
}

const marker = manifest.activeDocMarker
for (const file of manifest.activeDocs) {
  if (!existsSync(resolve(root, file))) continue
  if (!read(file).includes(marker)) warn(`active doc missing "${marker}": ${file}`)
}

const specFiles = files.filter((file) => /^docs\/spec\/\d{2}-.+\.md$/.test(file))
const indexTexts = manifest.specIndexFiles.map((file) => (existsSync(resolve(root, file)) ? read(file) : ''))
for (const file of specFiles) {
  const base = file.split('/').pop()
  if (!indexTexts.some((text) => text.includes(base))) warn(`spec not referenced by an index file: ${file}`)
  if (!read(file).includes(marker)) warn(`spec missing "${marker}": ${file}`)
}

for (const dir of manifest.scriptMarkerDirs) {
  const scripts = files.filter((file) => file.startsWith(`${dir}/`) && file.endsWith('.mjs'))
  for (const file of scripts) {
    const head = read(file).split('\n').slice(0, 12).join('\n')
    if (!manifest.scriptMarkers.some((m) => head.includes(m))) {
      fail(`script missing ${manifest.scriptMarkers.join('/')} marker: ${file}`)
    }
  }
}

for (const file of manifest.generatedRootWarnings) {
  if (existsSync(resolve(root, file))) warn(`generated file present (ignored, do not edit): ${file}`)
}

console.log(`layout check: ${files.length} paths (tracked + untracked non-ignored)`)
for (const message of warnings) console.log(`WARN ${message}`)
for (const message of errors) console.log(`FAIL ${message}`)
if (errors.length) {
  console.error(`layout check failed: ${errors.length} error(s)`)
  process.exit(1)
}
console.log('layout check: OK')
