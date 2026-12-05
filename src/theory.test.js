import { describe, expect, it } from 'vitest'
import {
  CIRCLE_OF_FIFTHS,
  buildChord,
  chordFormula,
  keyChanges,
  nameHeld,
  progressionList,
  withBass,
  chordForStep,
  chordKey,
  chordMatches,
  generateStream,
  identifyChord,
  keySignature,
  makeKey,
  noteLabel,
  startGenerator,
} from './theory.js'

const names = (tones) => tones.map((t) => t.name).join(' ')
const ALL_KEYS = CIRCLE_OF_FIFTHS.flatMap((k) => [
  [k.major, 'major'],
  [k.minor, 'minor'],
])
// Root-position MIDI notes for a chord, starting at C3.
const notes = (chord) => new Set(chord.tones.map((t, i) => 48 + t.pc + (i > 0 && t.pc < chord.root.pc ? 12 : 0)))

describe('makeKey', () => {
  it('spells scales with one letter per degree', () => {
    expect(names(makeKey('E♭', 'major').scale)).toBe('E♭ F G A♭ B♭ C D')
    expect(names(makeKey('F♯', 'major').scale)).toBe('F♯ G♯ A♯ B C♯ D♯ E♯')
    expect(names(makeKey('C', 'minor').scale)).toBe('C D E♭ F G A♭ B♭')
  })

  it('raises the 7th in harmonic minor, with a double sharp where needed', () => {
    expect(names(makeKey('A', 'minor').harmonic)).toBe('A B C D E F G♯')
    expect(names(makeKey('G♯', 'minor').harmonic)).toBe('G♯ A♯ B C♯ D♯ E F𝄪')
    expect(names(makeKey('F', 'minor').harmonic)).toBe('F G A♭ B♭ C D♭ E')
  })

  it('has the parallel scale for borrowed chords', () => {
    expect(names(makeKey('C', 'major').parallel)).toBe('C D E♭ F G A♭ B♭')
    expect(names(makeKey('A', 'minor').parallel)).toBe('A B C♯ D E F♯ G♯')
  })

  it('uses every letter once in every key', () => {
    for (const [tonic, mode] of ALL_KEYS) {
      const letters = makeKey(tonic, mode).scale.map((n) => n.name[0])
      expect(new Set(letters).size, `${tonic} ${mode}`).toBe(7)
    }
  })
})

describe('keySignature', () => {
  it('counts sharps and flats in order', () => {
    expect(keySignature(makeKey('C', 'major'))).toEqual({ type: null, count: 0, notes: [] })
    expect(keySignature(makeKey('A', 'major'))).toEqual({ type: 'sharp', count: 3, notes: ['F♯', 'C♯', 'G♯'] })
    expect(keySignature(makeKey('C', 'minor'))).toEqual({ type: 'flat', count: 3, notes: ['B♭', 'E♭', 'A♭'] })
  })

  it('pairs each major key with its relative minor', () => {
    for (const { major, minor } of CIRCLE_OF_FIFTHS) {
      // Same notes; F♯ major / E♭ minor at the bottom of the circle are spelled differently.
      const pcs = (key) => key.scale.map((n) => n.pc).sort((x, y) => x - y)
      expect(pcs(makeKey(minor, 'minor'))).toEqual(pcs(makeKey(major, 'major')))
      if (major !== 'F♯') expect(keySignature(makeKey(minor, 'minor'))).toEqual(keySignature(makeKey(major, 'major')))
    }
  })
})

describe('buildChord', () => {
  const C = makeKey('C', 'major')
  const a = makeKey('A', 'minor')

  it('builds diatonic triads and sevenths', () => {
    const triads = [0, 1, 2, 3, 4, 5, 6].map((d) => buildChord(C, d))
    expect(triads.map((c) => c.numeral)).toEqual(['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'])
    expect(triads.map((c) => c.name)).toEqual(['C', 'Dm', 'Em', 'F', 'G', 'Am', 'B°'])
    const sevenths = [0, 1, 4, 6].map((d) => buildChord(C, d, { variant: 'seventh' }))
    expect(sevenths.map((c) => c.name)).toEqual(['Cmaj7', 'Dm7', 'G7', 'Bm7♭5'])
    expect(sevenths.map((c) => c.numeral)).toEqual(['Imaj7', 'ii7', 'V7', 'viiø7'])
  })

  it('takes V and vii° from harmonic minor', () => {
    expect(buildChord(a, 4).name).toBe('Em')
    expect(buildChord(a, 4, { harmonic: true }).name).toBe('E')
    expect(buildChord(a, 6, { harmonic: true, variant: 'seventh' }).name).toBe('G♯°7')
  })

  it('builds suspended chords', () => {
    expect(names(buildChord(C, 4, { sus: 4 }).tones)).toBe('G C D')
    expect(buildChord(C, 4, { sus: 4, variant: 'seventh' }).name).toBe('G7sus4')
    expect(buildChord(C, 0, { sus: 2 }).name).toBe('Csus2')
    // No standard name for a sus2 with a 7th: it stays a triad.
    expect(buildChord(C, 0, { sus: 2, variant: 'seventh' }).name).toBe('Csus2')
  })

  it('builds extended chords that fit the key', () => {
    const seen = new Set()
    for (let i = 0; i < 200; i++) seen.add(buildChord(C, 0, { variant: 'extended' }).name)
    expect([...seen].sort()).toEqual(['C6', 'Cadd9', 'Cmaj9'])
    // vii° has no 6 / add9 / 9 in the key: it falls back to the seventh chord.
    expect(buildChord(C, 6, { variant: 'extended' }).name).toBe('Bm7♭5')
  })

  it('builds a chord on every degree of every key, for every variant', () => {
    for (const [tonic, mode] of ALL_KEYS) {
      const key = makeKey(tonic, mode)
      for (let d = 0; d < 7; d++) {
        for (const variant of ['triad', 'seventh', 'extended']) {
          expect(() => buildChord(key, d, { variant })).not.toThrow()
        }
      }
    }
  })
})

describe('chordForStep', () => {
  const C = makeKey('C', 'major')
  const a = makeKey('A', 'minor')
  const chord = (key, step, variant = 'triad') => {
    const c = chordForStep(key, step, variant)
    return `${c.numeral} ${c.name}`
  }

  it('borrows chords from the parallel minor in major keys', () => {
    expect(chord(C, 'p7')).toBe('♭VII B♭')
    expect(chord(C, 'p6')).toBe('♭VI A♭')
    expect(chord(C, 'p3')).toBe('♭III E♭')
    expect(chord(C, 'p4')).toBe('iv Fm')
    expect(chord(C, 'p7', 'seventh')).toBe('♭VII7 B♭7')
  })

  it('borrows from the parallel major in minor keys, as triads only', () => {
    expect(chord(a, 'p4')).toBe('IV D')
    expect(chord(a, 'p4', 'seventh')).toBe('IV D')
    expect(chord(a, 'p1')).toBe('I A')
  })

  it('builds secondary dominants as dominant 7th chords', () => {
    expect(chord(C, 'V/5')).toBe('V7/V D7')
    expect(chord(C, 'V/6')).toBe('V7/vi E7')
    expect(chord(C, 'V/2')).toBe('V7/ii A7')
    expect(chord(C, 'V/4')).toBe('V7/IV C7')
    expect(chord(a, 'V/4')).toBe('V7/iv A7')
    expect(chord(a, 'V/3')).toBe('V7/III G7')
    expect(names(chordForStep(makeKey('E♭', 'major'), 'V/5', 'triad').tones)).toBe('F A C E♭')
  })

  it('reads sus and harmonic modifiers', () => {
    expect(chord(C, '5s4')).toBe('Vsus4 Gsus4')
    expect(chord(a, '5h')).toBe('V E')
    expect(chord(a, '7h')).toBe('vii° G♯°')
  })
})

describe('chordMatches', () => {
  const G7 = buildChord(makeKey('C', 'major'), 4, { variant: 'seventh' })

  it('accepts any voicing, inversion and doubling', () => {
    expect(chordMatches(new Set([55, 59, 62, 65]), G7)).toBe(true)
    expect(chordMatches(new Set([47, 53, 55, 62, 67]), G7)).toBe(true)
  })

  it('rejects missing or extra notes', () => {
    expect(chordMatches(new Set([55, 59, 62]), G7)).toBe(false)
    expect(chordMatches(new Set([55, 59, 62, 65, 60]), G7)).toBe(false)
    expect(chordMatches(new Set(), G7)).toBe(false)
  })
})

describe('identifyChord', () => {
  const C = makeKey('C', 'major')
  const id = (...midi) => identifyChord(new Set(midi), C)

  it('names triads, sevenths and inversions', () => {
    expect(id(60, 64, 67)).toBe('C')
    expect(id(64, 67, 72)).toBe('C/E')
    expect(id(57, 60, 64)).toBe('Am')
    expect(id(60, 62, 65, 69)).toBe('Dm7/C')
    expect(id(71, 74, 77)).toBe('B°')
  })

  it('names sus, added-note and ninth chords', () => {
    expect(id(60, 62, 67)).toBe('Csus2')
    expect(id(55, 60, 62)).toBe('Gsus4')
    expect(id(55, 60, 62, 65)).toBe('G7sus4')
    expect(id(60, 64, 67, 69)).toBe('C6')
    expect(id(57, 60, 64, 67)).toBe('Am7') // same notes as C6, A in the bass
    expect(id(65, 69, 72, 74)).toBe('F6') // same notes as Dm7, F in the bass
    expect(id(60, 62, 64, 67)).toBe('Cadd9')
    expect(id(53, 57, 60, 64, 67)).toBe('Fmaj9')
  })

  it('spells borrowed notes as flats', () => {
    expect(id(58, 62, 65)).toBe('B♭')
    expect(id(56, 60, 63)).toBe('A♭')
  })

  it('gives up on two notes or six', () => {
    expect(id(60, 64)).toBe(null)
    expect(id(60, 62, 64, 65, 67, 69)).toBe(null)
  })

  it('names every chord the generator can produce', () => {
    for (const [tonic, mode] of ALL_KEYS) {
      const key = makeKey(tonic, mode)
      for (const chordType of ['triads', 'sevenths', 'extended']) {
        const { chords } = generateStream(
          { source: 'progressions', chordType, rotate: 'off' },
          startGenerator(tonic, mode),
          60,
          null,
        )
        for (const c of chords) expect(identifyChord(notes(c), key), `${c.name} in ${tonic} ${mode}`).toBe(c.name)
      }
    }
  })
})

describe('generateStream', () => {
  const options = { source: 'progressions', chordType: 'triads', rotate: 'off', rotateEvery: 2 }

  it('never repeats a chord back to back', () => {
    for (const [tonic, mode] of ALL_KEYS) {
      for (const source of ['progressions', 'random']) {
        const { chords } = generateStream({ ...options, source }, startGenerator(tonic, mode), 300, null)
        for (let i = 1; i < chords.length; i++) expect(chords[i].name).not.toBe(chords[i - 1].name)
      }
    }
  })

  it('continues from the generator state', () => {
    const first = generateStream(options, startGenerator('C', 'major'), 3, null)
    const more = generateStream(options, first.gen, 3, null)
    expect(more.chords[0].name).not.toBe(first.chords.at(-1).name)
    expect(more.gen.inKey).toBeGreaterThan(first.gen.inKey)
  })

  it('labels chords with their progression', () => {
    const { chords } = generateStream(options, startGenerator('C', 'major'), 20, null)
    for (const c of chords) {
      expect(c.progression.numerals[c.progression.step]).toBe(c.numeral)
    }
    const random = generateStream({ ...options, source: 'random' }, startGenerator('C', 'major'), 8, null)
    expect(random.chords.every((c) => c.progression === null)).toBe(true)
    expect(random.chords[0].name).toBe('C') // random chords start on the tonic
  })

  it('stays in the key with rotation off', () => {
    const { chords } = generateStream(options, startGenerator('D', 'major'), 50, null)
    expect(chords.every((c) => c.tonic === 'D' && c.mode === 'major' && !c.newKey)).toBe(true)
  })

  it('moves round the circle of fifths', () => {
    const { chords } = generateStream({ ...options, rotate: 'fifths', rotateEvery: 1 }, startGenerator('C', 'major'), 40, null)
    const keys = chords.filter((c) => c.newKey).map((c) => c.tonic)
    expect(keys.slice(0, 4)).toEqual(['G', 'D', 'A', 'E'])
  })

  it('changes key every N progressions', () => {
    const { chords } = generateStream({ ...options, rotate: 'fifths', rotateEvery: 2 }, startGenerator('C', 'major'), 60, null)
    // A new progression starts wherever the step number goes back down.
    let chunks = 0
    let prevStep = Infinity
    for (const c of chords) {
      if (c.progression.step <= prevStep) {
        if (c.newKey) {
          expect(chunks).toBe(2)
          chunks = 0
        }
        chunks++
      }
      prevStep = c.progression.step
    }
  })

  it('keeps the mode when changing key at random', () => {
    const { chords } = generateStream({ ...options, rotate: 'random', rotateEvery: 1 }, startGenerator('A', 'minor'), 60, null)
    expect(chords.every((c) => c.mode === 'minor')).toBe(true)
    expect(new Set(chords.map((c) => c.tonic)).size).toBeGreaterThan(3)
  })

  it('favours slow keys with focus on weak spots', () => {
    const stats = { chords: {}, keys: { 'D major': { n: 5, avg: 9000 } } }
    for (const k of CIRCLE_OF_FIFTHS) if (k.major !== 'D') stats.keys[`${k.major} major`] = { n: 5, avg: 1000 }
    const opts = { ...options, rotate: 'random', rotateEvery: 1, focusWeak: true }
    const { chords } = generateStream(opts, startGenerator('C', 'major'), 400, stats)
    // Leaving D can't go to D, so at most every other change goes there; evenly it would be 1 in 11.
    const visits = chords.filter((c) => c.newKey)
    const toD = visits.filter((c) => c.tonic === 'D').length
    expect(toD / visits.length).toBeGreaterThan(0.3)
  })

  it('favours slow chords with focus on weak spots', () => {
    const stats = { chords: { [chordKey('Em', 'C', 'major')]: { n: 5, avg: 9000 } }, keys: {} }
    for (const name of ['C', 'Dm', 'F', 'G', 'Am', 'B°']) stats.chords[chordKey(name, 'C', 'major')] = { n: 5, avg: 1000 }
    const opts = { ...options, source: 'random', focusWeak: true }
    const { chords } = generateStream(opts, startGenerator('C', 'major'), 400, stats)
    expect(chords.filter((c) => c.name === 'Em').length / chords.length).toBeGreaterThan(0.35)
  })
})

describe('noteLabel', () => {
  it('names MIDI notes with octaves', () => {
    expect(noteLabel(60)).toBe('C4')
    expect(noteLabel(61)).toBe('C♯4')
    expect(noteLabel(36)).toBe('C2')
  })
})

describe('more progression steps', () => {
  const C = makeKey('C', 'major')
  const a = makeKey('A', 'minor')
  const chord = (key, step, variant = 'triad') => {
    const c = chordForStep(key, step, variant)
    return `${c.numeral} ${c.name}`
  }

  it('builds dominant 7ths on scale degrees for the blues', () => {
    expect(['1d', '4d', '5d'].map((s) => chord(C, s))).toEqual(['I7 C7', 'IV7 F7', 'V7 G7'])
    expect(chord(a, '4d')).toBe('IV7 D7') // Dorian vamp
    expect(names(chordForStep(makeKey('B♭', 'major'), '4d', 'triad').tones)).toBe('E♭ G B♭ D♭')
  })

  it('forces a seventh with "7", even with triads', () => {
    expect(chord(a, '17')).toBe('i7 Am7')
    expect(chord(a, '5h7')).toBe('V7 E7')
    expect(chord(C, 'p47')).toBe('iv7 Fm7')
    expect(chord(C, 'p77')).toBe('♭VII7 B♭7')
  })

  it('rejects malformed steps', () => {
    expect(() => chordForStep(C, '8', 'triad')).toThrow()
    expect(() => chordForStep(C, 'x1', 'triad')).toThrow()
  })

  it('lists every progression of a mode with readable numerals', () => {
    for (const mode of ['major', 'minor']) {
      const list = progressionList(mode)
      expect(new Set(list.map((p) => p.id)).size).toBe(list.length) // ids are unique
      for (const p of list) expect(p.numerals.length).toBeGreaterThan(1)
    }
    const blues = progressionList('major').find((p) => p.name === '12-bar blues (changes)')
    expect(blues.numerals).toEqual(['I7', 'IV7', 'I7', 'V7', 'IV7', 'I7'])
  })

  it('builds every progression in every key', () => {
    for (const [tonic, mode] of ALL_KEYS) {
      for (const { id } of progressionList(mode)) {
        for (const variant of ['triad', 'seventh', 'extended']) {
          expect(() => id.split(' ').map((s) => chordForStep(makeKey(tonic, mode), s, variant))).not.toThrow()
        }
      }
    }
  })
})

describe('drilling one progression', () => {
  const drill = { source: 'drill', drill: '2 5 1', chordType: 'triads', rotate: 'off', rotateEvery: 4 }
  const keysOf = (chords) => chords.filter((c, i) => i === 0 || c.newKey).map((c) => c.tonic)

  it('plays only that progression, once per key', () => {
    const { chords } = generateStream(drill, startGenerator('C', 'major'), 30, null)
    expect(chords.slice(0, 6).map((c) => c.name)).toEqual(['Dm', 'G', 'C', 'Am', 'D', 'G'])
    expect(chords.every((c) => c.progression.numerals.join(' ') === 'ii V I')).toBe(true)
  })

  it('goes round the circle of fifths when key changes are off', () => {
    expect(keyChanges(drill)).toEqual({ rotate: 'fifths', rotateEvery: 1 })
    const { chords } = generateStream(drill, startGenerator('C', 'major'), 40, null)
    expect(keysOf(chords).slice(0, 13)).toEqual(['C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'D♭', 'A♭', 'E♭', 'B♭', 'F', 'C'])
  })

  it('visits all 12 keys before repeating when random', () => {
    const { chords } = generateStream({ ...drill, rotate: 'random' }, startGenerator('C', 'major'), 40, null)
    expect(new Set(keysOf(chords).slice(0, 12)).size).toBe(12)
  })

  it('numbers the keys 1 to 12', () => {
    const { chords } = generateStream(drill, startGenerator('C', 'major'), 40, null)
    const numbers = chords.filter((c, i) => i === 0 || c.newKey).map((c) => c.keyNumber)
    expect(numbers.slice(0, 13)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 1])
  })

  it('falls back to the first progression of the mode for an unknown id', () => {
    const { chords } = generateStream({ ...drill, drill: 'nope' }, startGenerator('A', 'minor'), 4, null)
    expect(chords[0].progression.numerals).toEqual(progressionList('minor')[0].numerals)
  })
})

describe('bass notes', () => {
  const C = makeKey('C', 'major')

  it('names inversions with a slash and requires the bass note lowest', () => {
    const seen = new Map()
    for (let i = 0; i < 100; i++) {
      const c = withBass(buildChord(C, 4, { variant: 'seventh' }), 'inversions', null)
      seen.set(c.name, c.inversion)
    }
    expect(Object.fromEntries(seen)).toEqual({
      G7: 'root position',
      'G7/B': '1st inversion',
      'G7/D': '2nd inversion',
      'G7/F': '3rd inversion',
    })
    const GB = withBass(buildChord(C, 4), 'smooth', 59) // B is the closest chord tone to B
    expect(GB.name).toBe('G/B')
    expect(chordMatches(new Set([47, 55, 62]), GB)).toBe(true)
    expect(chordMatches(new Set([43, 59, 62]), GB)).toBe(false) // G lowest
  })

  it('never puts an added 6th or 9th in the bass', () => {
    for (let i = 0; i < 200; i++) {
      const c = withBass(buildChord(C, 0, { variant: 'extended' }), 'inversions', null)
      expect(['C', 'E', 'G', 'B']).toContain(c.bass.name)
    }
  })

  it('keeps the bass line moving by small steps with smooth voicing', () => {
    const opts = { source: 'progressions', chordType: 'triads', rotate: 'off', voicing: 'smooth' }
    const { chords } = generateStream(opts, startGenerator('C', 'major'), 200, null)
    for (let i = 1; i < chords.length; i++) {
      const d = Math.abs(chords[i].bass.pc - chords[i - 1].bass.pc) % 12
      expect(Math.min(d, 12 - d)).toBeLessThanOrEqual(3) // a chord always has a tone within a minor 3rd
    }
  })

  it('still never repeats a chord back to back', () => {
    for (const voicing of ['inversions', 'smooth']) {
      const opts = { source: 'progressions', chordType: 'mixed', rotate: 'fifths', rotateEvery: 1, voicing }
      const { chords } = generateStream(opts, startGenerator('C', 'major'), 300, null)
      for (let i = 1; i < chords.length; i++) expect(chords[i].plainName).not.toBe(chords[i - 1].plainName)
    }
  })

  it('identifies what you play as the same slash chord', () => {
    const { chords } = generateStream(
      { source: 'progressions', chordType: 'sevenths', rotate: 'off', voicing: 'inversions' },
      startGenerator('C', 'major'),
      100,
      null,
    )
    for (const c of chords) {
      const held = new Set(c.pcs.map((pc) => (pc === c.bass.pc ? 48 : 60) + pc))
      expect(chordMatches(held, c)).toBe(true)
      expect(nameHeld(held, C, c)).toBe(c.name)
    }
  })
})

describe('chordFormula', () => {
  const C = makeKey('C', 'major')
  const f = (chord) => chordFormula(chord).join(' ')

  it('spells chord tones as intervals above the root', () => {
    expect(f(buildChord(C, 0))).toBe('1 3 5')
    expect(f(buildChord(C, 1, { variant: 'seventh' }))).toBe('1 ♭3 5 ♭7')
    expect(f(buildChord(C, 6, { variant: 'seventh' }))).toBe('1 ♭3 ♭5 ♭7')
    expect(f(buildChord(makeKey('A', 'minor'), 6, { harmonic: true, variant: 'seventh' }))).toBe('1 ♭3 ♭5 𝄫7')
    expect(f(buildChord(C, 4, { sus: 4, variant: 'seventh' }))).toBe('1 4 5 ♭7')
    expect(f(buildChord(C, 0, { sus: 2 }))).toBe('1 2 5')
  })

  it('calls the added note of add9 and 9 chords a 9th', () => {
    const names9 = new Set()
    for (let i = 0; i < 100; i++) {
      const c = buildChord(C, 1, { variant: 'extended' })
      names9.add(`${c.name}: ${f(c)}`)
    }
    expect([...names9].sort()).toEqual(['Dm(add9): 1 ♭3 5 9', 'Dm6: 1 ♭3 5 6', 'Dm9: 1 ♭3 5 ♭7 9'])
  })
})
