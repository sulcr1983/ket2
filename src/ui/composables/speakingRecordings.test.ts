import { describe, expect, it } from 'vitest'
import {
  getSpeakingRecording,
  listSpeakingRecordingTurns,
  releaseSpeakingRecordings,
  rememberSpeakingRecording,
} from './speakingRecordings'

describe('speaking recordings handoff (AC-S04)', () => {
  it('keeps PCM in memory per turn and overwrites a retried turn', () => {
    const first = new ArrayBuffer(8)
    const second = new ArrayBuffer(16)
    rememberSpeakingRecording('sp_a', 't1', first)
    rememberSpeakingRecording('sp_a', 't2', new ArrayBuffer(4))
    rememberSpeakingRecording('sp_a', 't1', second)

    expect(getSpeakingRecording('sp_a', 't1')).toBe(second)
    expect(listSpeakingRecordingTurns('sp_a')).toEqual(['t1', 't2'])
  })

  it('drops everything for the session on release and keeps other sessions', () => {
    rememberSpeakingRecording('sp_a', 't1', new ArrayBuffer(8))
    rememberSpeakingRecording('sp_b', 't1', new ArrayBuffer(8))

    releaseSpeakingRecordings('sp_a')
    expect(getSpeakingRecording('sp_a', 't1')).toBeUndefined()
    expect(listSpeakingRecordingTurns('sp_a')).toEqual([])
    expect(getSpeakingRecording('sp_b', 't1')).toBeInstanceOf(ArrayBuffer)
    releaseSpeakingRecordings('sp_b')
  })
})
