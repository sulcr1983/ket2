import { describe, expect, it } from 'vitest'
import { parseIseConfig } from './ise-config'

const expected = { appid: '12345678', apikey: 'apikey-value', apisecret: 'apisecret-value' }

describe('parseIseConfig', () => {
  it('parses .env style KEY=VALUE lines with prefixes and quotes', () => {
    expect(
      parseIseConfig(
        [
          '# 讯飞控制台',
          'export XFYUN_ISE_APPID="12345678"',
          'const API_KEY = \'apikey-value\';',
          'XFYUN_ISE_API_SECRET=apisecret-value',
        ].join('\r\n'),
      ),
    ).toEqual(expected)
  })

  it('parses console labels with ASCII or full-width colons', () => {
    expect(
      parseIseConfig('APPID：12345678\nAPIKey: apikey-value\nAPISecret：apisecret-value'),
    ).toEqual(expected)
  })

  it('parses labels and values on separate lines', () => {
    expect(
      parseIseConfig('服务接口认证信息\nAPPID\n12345678\nAPIKey\napikey-value\nAPISecret\napisecret-value'),
    ).toEqual(expected)
  })

  it('parses JSON objects', () => {
    expect(
      parseIseConfig(
        JSON.stringify({ appId: '12345678', apiKey: 'apikey-value', apiSecret: 'apisecret-value' }),
      ),
    ).toEqual(expected)
  })

  it('parses whitespace separated key/value pairs', () => {
    expect(parseIseConfig('APPID 12345678\nAPI_KEY apikey-value\nAPI_SECRET apisecret-value')).toEqual(
      expected,
    )
  })

  it('returns empty when nothing recognizable is provided', () => {
    expect(parseIseConfig('')).toEqual({})
    expect(parseIseConfig('hello world')).toEqual({})
  })
})
