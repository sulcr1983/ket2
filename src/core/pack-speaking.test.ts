import { describe, expect, it } from 'vitest'
import {
  assertPack,
  assertPackManifest,
  assertPackMatchesManifest,
  assertSpeakingPack,
  assertSpeakingPackManifest,
  hasSpeakingModule,
  type SpeakingPack,
  type SpeakingPackManifest,
} from './pack'

const speakingPack: SpeakingPack = {
  schemaVersion: 1,
  packageId: 'ket-speaking-2026',
  version: '2026.12.15.1',
  title: 'KET 口语演练 Part 1–2',
  level: 'A2',
  modules: ['speaking'],
  scenes: [
    {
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
          prompt: "What's your name? Can you spell your family name?",
          sample: 'My name is Xinxin. My family name is Su - S-U, Su.',
          tip: '拼写要慢、隔字母读。',
          tipErr: null,
          audio: 's/p1-01.mp3',
          sampleAudio: 's/p1-01-a.mp3',
        },
      ],
    },
    {
      sceneId: 'sp-p2-01',
      mode: 'part2',
      topic: '周末计划',
      roles: ['partner', 'child'],
      img: 'img/p2-01.jpg',
      points: ['park', 'ride bikes'],
      turns: [
        {
          turnId: 'sp-p2-01-t1',
          itemId: 'p2-01',
          role: 'partner',
          prompt: "It's sunny on Saturday. What can we do together?",
          sample: 'We can go to the park and ride our bikes.',
          tip: '先回应同伴，再补充细节。',
          tipErr: null,
          audio: 's/p2-01.mp3',
          sampleAudio: 's/p2-01-a.mp3',
        },
        {
          turnId: 'sp-p2-01-t2',
          itemId: 'p2-01',
          role: 'partner',
          prompt: 'Good idea! What time shall we meet?',
          sample: "Let's meet at ten in the morning, at the park gate.",
          tip: '',
          tipErr: null,
          audio: 's/p2-01-f1.mp3',
          sampleAudio: '',
        },
      ],
    },
  ],
}

const speakingManifest: SpeakingPackManifest = {
  packId: 'ket-speaking-2026',
  version: '2026.12.15.1',
  schemaVersion: 1,
  name: 'KET 口语演练 Part 1–2',
  count: 2,
  sha256: 'a'.repeat(64),
  rawBytes: 100,
  path: 'pack.json',
}

describe('speaking pack contract', () => {
  it('accepts a well-formed pack and dispatches by module', () => {
    expect(hasSpeakingModule(speakingPack)).toBe(true)
    expect(() => assertSpeakingPack(speakingPack)).not.toThrow()
    expect(() => assertPack(speakingPack)).not.toThrow()
    expect(() => assertSpeakingPackManifest(speakingManifest)).not.toThrow()
    expect(() => assertPackManifest(speakingManifest)).not.toThrow()
    expect(() => assertPackMatchesManifest(speakingPack, speakingManifest)).not.toThrow()
  })

  it('accepts non-KET naming (e.g. ELLLO) after D-268 relaxation', () => {
    const elllo: SpeakingPack = {
      schemaVersion: 1,
      packageId: 'elllo-speaking-2026',
      version: '2026.12.24.1',
      title: 'ELLLO 双人对话',
      level: 'A2',
      modules: ['speaking'],
      scenes: [
        {
          sceneId: 'sp-elllo-1451',
          mode: 'part1',
          topic: 'Favorites',
          roles: ['examiner', 'child'],
          img: '',
          points: [],
          turns: [
            {
              turnId: 'sp-elllo-1451-t1',
              itemId: 'elllo-1451-01',
              role: 'examiner',
              prompt: 'What is your favorite food?',
              sample: 'My favorite food is avocado.',
              tip: '',
              tipErr: null,
              audio: '',
              sampleAudio: '',
            },
          ],
        },
      ],
    }
    expect(() => assertSpeakingPack(elllo)).not.toThrow()
  })

  it('still rejects an absolute/foreign audio path', () => {
    const badAudio: SpeakingPack = {
      ...speakingPack,
      scenes: [
        { ...speakingPack.scenes[0], turns: [{ ...speakingPack.scenes[0].turns[0], audio: 'https://x/y.mp3' }] },
      ],
    }
    expect(() => assertSpeakingPack(badAudio)).toThrow(/invalid audio/)
  })

  it('rejects broken turn ids, audio paths and part 1 images', () => {
    const badTurnId: SpeakingPack = {
      ...speakingPack,
      scenes: [{ ...speakingPack.scenes[0], turns: [{ ...speakingPack.scenes[0].turns[0], turnId: 'sp-p1-01-t9' }] }],
    }
    expect(() => assertSpeakingPack(badTurnId)).toThrow(/turn id must be/)

    const badAudio: SpeakingPack = {
      ...speakingPack,
      scenes: [
        { ...speakingPack.scenes[0], turns: [{ ...speakingPack.scenes[0].turns[0], audio: 'audio/p1-01.mp3' }] },
      ],
    }
    expect(() => assertSpeakingPack(badAudio)).toThrow(/invalid audio/)

    const part1WithImage: SpeakingPack = {
      ...speakingPack,
      scenes: [{ ...speakingPack.scenes[0], img: 'img/p2-01.jpg' }],
    }
    expect(() => assertSpeakingPack(part1WithImage)).toThrow(/must not have an image/)

    const part2WithoutImage: SpeakingPack = {
      ...speakingPack,
      scenes: [{ ...speakingPack.scenes[1], img: '' }],
    }
    expect(() => assertSpeakingPack(part2WithoutImage)).toThrow(/needs img/)
  })

  it('rejects a manifest that carries a pool', () => {
    expect(() =>
      assertSpeakingPackManifest({
        ...speakingManifest,
        poolRef: { ver: '2026.12.11.3', sha256: 'a'.repeat(64) },
      } as unknown as SpeakingPackManifest),
    ).toThrow(/must not carry a pool/)
  })

  it('rejects a pack that does not match its manifest', () => {
    expect(() =>
      assertPackMatchesManifest(speakingPack, { ...speakingManifest, packId: 'other' }),
    ).toThrow(/packId mismatch/)
    expect(() => assertPackMatchesManifest(speakingPack, { ...speakingManifest, count: 3 })).toThrow(
      /count mismatch/,
    )
  })
})
