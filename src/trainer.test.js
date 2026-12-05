import { describe, expect, it } from 'vitest'
import { buildChord, makeKey } from './theory.js'
import { DEFAULT_SETTINGS, HISTORY, initialState, reducer } from './trainer.js'

const C = makeKey('C', 'major')
const chord = (degree) => ({ ...buildChord(C, degree), tonic: 'C', mode: 'major', progression: null })
// A fixed stream: C F G Am C F G Am …
const stream = (count, start = 0) => ({
  chords: Array.from({ length: count }, (_, i) => chord([0, 3, 4, 5][(start + i) % 4])),
  gen: { tonic: 'C', mode: 'major', inKey: 1, lastChunk: null },
})

const run = (state, ...actions) => actions.reduce(reducer, state)
const press = (...notes) => notes.map((note) => ({ type: 'noteOn', note }))
const release = (...notes) => notes.map((note) => ({ type: 'noteOff', note }))
const check = (more = stream(4, 3)) => ({ type: 'check', more })
const current = (state) => state.queue[state.idx].name

describe('trainer reducer', () => {
  const start = () => initialState(DEFAULT_SETTINGS, stream(3))

  it('starts on the first chord', () => {
    const s = start()
    expect(current(s)).toBe('C')
    expect(s.matched).toBe(false)
    expect(s.held.size).toBe(0)
  })

  it('tracks held notes', () => {
    const s = run(start(), ...press(60, 64), ...release(60))
    expect([...s.held]).toEqual([64])
  })

  it('marks the chord played only once it is checked', () => {
    let s = run(start(), ...press(60, 64, 67))
    expect(s.matched).toBe(false)
    s = run(s, check())
    expect(s.matched).toBe(true)
    expect(current(s)).toBe('C')
  })

  it('ignores a wrong chord', () => {
    const s = run(start(), ...press(60, 63, 67), check())
    expect(s.matched).toBe(false)
  })

  it('moves on only after every key is released', () => {
    let s = run(start(), ...press(60, 64, 67), check(), ...release(60, 64))
    expect(current(s)).toBe('C')
    s = run(s, ...release(67))
    expect(current(s)).toBe('F')
    expect(s.matched).toBe(false)
  })

  it('moves on after all notes off', () => {
    const s = run(start(), ...press(60, 64, 67), check(), { type: 'allOff' })
    expect(current(s)).toBe('F')
  })

  it('does not count a chord twice while it is held', () => {
    let s = run(start(), ...press(60, 64, 67), check(), ...release(64), ...press(64), check())
    expect(current(s)).toBe('C')
    s = run(s, ...release(60, 64, 67))
    expect(current(s)).toBe('F')
  })

  it('moves on when a key outside the played chord is pressed, keeping the held ones', () => {
    // C played; keep C and E down and add F and A: that is F (C F A), the next chord
    let s = run(start(), ...press(60, 64, 67), check(), ...release(67), ...press(65))
    expect(current(s)).toBe('F')
    expect(s.matched).toBe(false)
    s = run(s, ...press(69), ...release(64), check())
    expect(s.matched).toBe(true)
  })

  it('moves on when the keys still held form the next chord', () => {
    // Am7 then C: play A C E G, then let go of A
    const am7 = { ...buildChord(C, 5, { variant: 'seventh' }), tonic: 'C', mode: 'major', progression: null }
    let s = initialState(DEFAULT_SETTINGS, { chords: [am7, chord(0), chord(3)], gen: stream(1).gen })
    s = run(s, ...press(57, 60, 64, 67), check(), ...release(57))
    expect(current(s)).toBe('C')
    s = run(s, check())
    expect(s.matched).toBe(true)
  })

  it('appends more chords when the queue runs low, and keeps a short history', () => {
    let s = start()
    const play = { C: [60, 64, 67], F: [65, 69, 72], G: [67, 71, 74], Am: [69, 72, 76] }
    for (let i = 0; i < 10; i++) {
      const notes = play[current(s)]
      s = run(s, ...press(...notes), check(stream(4, s.queue.length)), ...release(...notes))
    }
    expect(s.idx).toBe(HISTORY)
    expect(s.queue.length).toBeGreaterThan(s.idx + 2)
    expect(new Set(s.queue.map((c) => c.id)).size).toBe(s.queue.length) // ids stay unique
  })

  it('replaces the queue when settings come with a new stream', () => {
    let s = run(start(), ...press(60, 64, 67), check())
    s = reducer(s, { type: 'settings', settings: { ...DEFAULT_SETTINGS, chordType: 'sevenths' }, stream: stream(3, 1) })
    expect(current(s)).toBe('F')
    expect(s.matched).toBe(false)
    expect(s.settings.chordType).toBe('sevenths')
  })

  it('keeps the queue when settings come without a stream', () => {
    const s = reducer(start(), { type: 'settings', settings: { ...DEFAULT_SETTINGS, showNames: false }, stream: null })
    expect(current(s)).toBe('C')
    expect(s.settings.showNames).toBe(false)
  })
})

describe('broken chords', () => {
  const start = (bass) => {
    const s = initialState({ ...DEFAULT_SETTINGS, style: 'broken' }, stream(3))
    if (!bass) return s
    const queue = [...s.queue]
    queue[0] = { ...queue[0], name: 'C/E', bass: queue[0].tones[1] }
    return { ...s, queue }
  }
  const tap = (...notes) => notes.flatMap((n) => [...press(n), ...release(n)])

  it('counts notes played one after another, even after release', () => {
    let s = run(start(), ...tap(60, 64))
    expect([...s.played]).toEqual([60, 64])
    s = run(s, check())
    expect(current(s)).toBe('C')
    s = run(s, ...tap(67), check())
    expect(current(s)).toBe('F') // complete and nothing held: straight on
  })

  it('waits for release when the last note is still held', () => {
    let s = run(start(), ...tap(60, 64), ...press(67), check())
    expect(s.matched).toBe(true)
    expect(current(s)).toBe('C')
    s = run(s, ...release(67))
    expect(current(s)).toBe('F')
  })

  it('accepts any order and octave', () => {
    const s = run(start(), ...tap(79, 48, 64), check())
    expect(current(s)).toBe('F')
  })

  it('marks a wrong note while held, and keeps the correct notes played so far', () => {
    let s = run(start(), ...press(60), ...press(62))
    expect([...s.played]).toEqual([60]) // C still counts (and stays green while held)
    expect([...s.wrong]).toEqual([62])
    s = run(s, ...release(62), ...release(60))
    expect(s.wrong.size).toBe(0)
    s = run(s, ...tap(64, 67), check())
    expect(current(s)).toBe('F')
  })

  it('moves on to the next chord with the bass note still held', () => {
    // C/E played with the bass E kept down, then the next chord (F) starts
    let s = run(start(true), ...press(64), ...tap(60, 67), check())
    expect(s.matched).toBe(true)
    s = run(s, ...press(65))
    expect(current(s)).toBe('F')
    expect([...s.played]).toEqual([65])
  })

  it('needs the bass note first when one is asked for', () => {
    let s = run(start(true), ...tap(60))
    expect(s.played.size).toBe(0) // C first, but the bass is E
    s = run(s, ...tap(64, 60, 67), check())
    expect(current(s)).toBe('F')
  })

  it('also counts the notes played together as a block chord', () => {
    const s = run(start(), ...press(60, 64, 67), check())
    expect(s.matched).toBe(true)
  })
})
