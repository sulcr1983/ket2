import { describe, expect, it } from 'vitest'
import type { SpeakingScene } from './pack'
import {
  allSpeakingTurnsAnswered,
  assertSpeakingAnswer,
  assertSpeakingStatusTransition,
  isSpeakingSessionEditable,
  speakingDegradeReason,
  speakingSessionId,
  summarizeSpeakingSession,
  weakSpeakingWords,
  withSpeakingAnswer,
  type SpeakingSession,
  type SpeakingTurnAnswer,
} from './speaking'

const scene: SpeakingScene = {
  sceneId: 'sp-p1-01',
  mode: 'part1',
  topic: '自我介绍',
  roles: ['examiner', 'child'],
  img: '',
  points: [],
  turns: [
    {
      turnId: 'sp-p1-01-t1',
      itemId: 'p1-01',
      role: 'examiner',
      prompt: "What's your name?",
      sample: 'My name is Xinxin.',
      tip: '只答名字。',
      tipErr: null,
      audio: 's/p1-01.mp3',
      sampleAudio: 's/p1-01-a.mp3',
    },
    {
      turnId: 'sp-p1-01-t2',
      itemId: 'p1-02',
      role: 'examiner',
      prompt: 'Where do you live?',
      sample: 'I live in Shanghai.',
      tip: '说城市。',
      tipErr: '没听清城市',
      audio: '',
      sampleAudio: '',
    },
  ],
}

function session(answers: SpeakingTurnAnswer[] = []): SpeakingSession {
  return {
    sessionId: 'sp_fixture_1',
    packId: 'ket-speaking-2026',
    packVersion: '2026.12.15.1',
    sceneId: scene.sceneId,
    turnIds: scene.turns.map((turn) => turn.turnId),
    answers,
    turnIndex: answers.length,
    status: 'active',
    startedAt: 1_000,
    updatedAt: 1_000,
  }
}

const speech: SpeakingTurnAnswer = {
  turnId: 'sp-p1-01-t1',
  kind: 'speech',
  scored: true,
  score: 80,
  weakWords: [{ word: 'Xinxin', score: 45 }],
  at: 2_000,
}
const text: SpeakingTurnAnswer = {
  turnId: 'sp-p1-01-t2',
  kind: 'text',
  text: 'I live in Beijing.',
  scored: false,
  reason: 'text',
  at: 3_000,
}

describe('speaking answer contract', () => {
  it('accepts scored speech, text and skip', () => {
    expect(() => assertSpeakingAnswer(speech)).not.toThrow()
    expect(() => assertSpeakingAnswer(text)).not.toThrow()
    expect(() =>
      assertSpeakingAnswer({ turnId: 't', kind: 'skip', scored: false, reason: 'skip', at: 1 }),
    ).not.toThrow()
  })

  it('rejects scores on non-speech answers, out-of-range scores and empty text', () => {
    expect(() =>
      assertSpeakingAnswer({ turnId: 't', kind: 'text', text: 'hi', scored: true, score: 80, at: 1 }),
    ).toThrow(/only speech/)
    expect(() =>
      assertSpeakingAnswer({ turnId: 't', kind: 'speech', scored: true, score: 120, at: 1 }),
    ).toThrow(/0\.\.100/)
    expect(() =>
      assertSpeakingAnswer({ turnId: 't', kind: 'speech', scored: false, score: 80, at: 1 }),
    ).toThrow(/no score/)
    expect(() => assertSpeakingAnswer({ turnId: 't', kind: 'text', text: '  ', scored: false, at: 1 })).toThrow(
      /needs content/,
    )
    expect(() => assertSpeakingAnswer({ turnId: '', kind: 'skip', scored: false, at: 1 })).toThrow(/turnId/)
  })
})

describe('speaking session state', () => {
  it('keeps one answer per turn and counts answered turns', () => {
    const first = withSpeakingAnswer(session(), speech, 2_000)
    expect(first.turnIndex).toBe(1)
    expect(allSpeakingTurnsAnswered(first)).toBe(false)

    const retried = withSpeakingAnswer(
      first,
      { ...speech, score: 95, weakWords: [], at: 2_500 },
      2_500,
    )
    expect(retried.answers).toHaveLength(1)
    expect(retried.answers[0]?.score).toBe(95)
    expect(retried.turnIndex).toBe(1)

    const done = withSpeakingAnswer(retried, text, 3_000)
    expect(done.turnIndex).toBe(2)
    expect(allSpeakingTurnsAnswered(done)).toBe(true)
    expect(done.answers.map((answer) => answer.turnId)).toEqual(['sp-p1-01-t1', 'sp-p1-01-t2'])
  })

  it('derives the session id from the opId and moves status only once', () => {
    expect(speakingSessionId('op_speaking_01')).toBe('sp_speaking_01')
    expect(isSpeakingSessionEditable('active')).toBe(true)
    expect(isSpeakingSessionEditable('completed')).toBe(false)
    expect(() => assertSpeakingStatusTransition('active', 'completed')).not.toThrow()
    expect(() => assertSpeakingStatusTransition('completed', 'completed')).toThrow(/cannot move/)
  })
})

describe('speaking scoring summary', () => {
  it('averages only scored rounds and lists unscored turns', () => {
    const result = summarizeSpeakingSession({
      session: session([speech, text]),
      scene,
      completedAt: 4_000,
      opId: 'op_speaking_01_complete',
    })
    expect(result.score).toBe(80)
    expect(result.scoredCount).toBe(1)
    expect(result.total).toBe(2)
    expect(result.unscored).toEqual(['sp-p1-01-t2'])
    expect(result.rounds[0]).toMatchObject({ turnId: 'sp-p1-01-t1', scored: true, score: 80 })
    expect(result.rounds[1]).toMatchObject({ kind: 'text', scored: false, text: 'I live in Beijing.' })
  })

  it('reports no score when nothing was scored', () => {
    const result = summarizeSpeakingSession({
      session: session([{ ...text, turnId: 'sp-p1-01-t1' }, text]),
      scene,
      completedAt: 4_000,
      opId: 'op_speaking_01_complete',
    })
    expect(result.score).toBeNull()
    expect(result.unscored).toEqual(['sp-p1-01-t1', 'sp-p1-01-t2'])
  })

  it('refuses to summarize a session with an unanswered turn', () => {
    expect(() =>
      summarizeSpeakingSession({ session: session([speech]), scene, completedAt: 4_000, opId: 'op_x' }),
    ).toThrow(/not answered/)
  })
})

describe('speaking degrade mapping', () => {
  it('picks weak words below the threshold and skips unscored ones', () => {
    expect(
      weakSpeakingWords([
        { word: 'My', score: 90 },
        { word: 'Xinxin', score: 45.4 },
        { word: '', score: 10 },
        { word: 'is', score: null },
      ]),
    ).toEqual([{ word: 'Xinxin', score: 45 }])
  })

  it('maps recorder, evaluator and TTS failures to one vocabulary', () => {
    expect(speakingDegradeReason('recorder', 'denied')).toBe('mic-denied')
    expect(speakingDegradeReason('recorder', 'unsupported')).toBe('mic-unavailable')
    expect(speakingDegradeReason('recorder', 'no-device')).toBe('mic-unavailable')
    expect(speakingDegradeReason('recorder', 'empty')).toBe('recording-empty')
    expect(speakingDegradeReason('recorder', 'decode')).toBe('recording-decode')
    expect(speakingDegradeReason('ise', 'no-key')).toBe('ise-no-key')
    expect(speakingDegradeReason('ise', 'offline')).toBe('ise-offline')
    expect(speakingDegradeReason('ise', 'invalid-text')).toBe('ise-invalid-text')
    expect(speakingDegradeReason('ise', 'invalid-audio')).toBe('recording-empty')
    expect(speakingDegradeReason('ise', '48195')).toBe('ise-unavailable')
    expect(speakingDegradeReason('ise', 'network')).toBe('ise-unavailable')
    expect(speakingDegradeReason('tts', 'whatever')).toBe('tts-unavailable')
  })
})
