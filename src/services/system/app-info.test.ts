import { describe, expect, it } from 'vitest'
import pkg from '../../../package.json'
import { getAppInfo } from './app-info'

describe('app info', () => {
  it('reflects package metadata for the settings page', () => {
    expect(getAppInfo()).toEqual({
      name: pkg.name,
      version: pkg.version,
      description: pkg.description,
    })
    expect(getAppInfo().version).toMatch(/^\d+\.\d+\.\d+/)
  })
})
