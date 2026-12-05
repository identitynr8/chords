// Music theory helpers: key spelling, diatonic chords, progressions, chord matching.

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B']
const LETTER_PC = [0, 2, 4, 5, 7, 9, 11]
const ACCIDENTAL_VALUE = { '': 0, '♯': 1, '♭': -1 }
const SCALE_INTERVALS = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
}
const NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII']
const SHARP_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
const FLAT_NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B']

// Major keys clockwise from C, each with its relative minor (same key signature).
export const CIRCLE_OF_FIFTHS = [
  { major: 'C', minor: 'A' },
  { major: 'G', minor: 'E' },
  { major: 'D', minor: 'B' },
  { major: 'A', minor: 'F♯' },
  { major: 'E', minor: 'C♯' },
  { major: 'B', minor: 'G♯' },
  { major: 'F♯', minor: 'E♭' },
  { major: 'D♭', minor: 'B♭' },
  { major: 'A♭', minor: 'F' },
  { major: 'E♭', minor: 'C' },
  { major: 'B♭', minor: 'G' },
  { major: 'F', minor: 'D' },
]

// Chord qualities keyed by the intervals (in semitones) above the root.
const QUALITIES = {
  '4,7': { suffix: '', upper: true, numeral: '' },
  '3,7': { suffix: 'm', upper: false, numeral: '' },
  '3,6': { suffix: '°', upper: false, numeral: '°' },
  '4,8': { suffix: '+', upper: true, numeral: '+' },
  '4,7,11': { suffix: 'maj7', upper: true, numeral: 'maj7' },
  '4,7,10': { suffix: '7', upper: true, numeral: '7' },
  '3,7,10': { suffix: 'm7', upper: false, numeral: '7' },
  '3,6,10': { suffix: 'm7♭5', upper: false, numeral: 'ø7' },
  '3,6,9': { suffix: '°7', upper: false, numeral: '°7' },
  '3,7,11': { suffix: 'm(maj7)', upper: false, numeral: '(maj7)' },
  '4,8,11': { suffix: '+maj7', upper: true, numeral: '+maj7' },
  // Suspended chords: the third is replaced by the 2nd or the 4th.
  '2,7': { suffix: 'sus2', upper: true, numeral: 'sus2' },
  '5,7': { suffix: 'sus4', upper: true, numeral: 'sus4' },
  '5,7,10': { suffix: '7sus4', upper: true, numeral: '7sus4' },
}

// Progressions as scale degrees (1-based). "h" = take the chord from harmonic minor (raised 7th);
// "s2" / "s4" = suspended chord (sus2 / sus4), usually resolving to the plain chord.
const PROGRESSIONS = {
  major: [
    ['1', '4', '5', '1'],
    ['1', '5', '6', '4'],
    ['2', '5', '1'],
    ['1', '6', '4', '5'],
    ['6', '4', '1', '5'],
    ['1', '4', '6', '5'],
    ['1', '6', '2', '5'],
    ['3', '6', '2', '5', '1'],
    ['4', '5', '3', '6'],
    ['1', '3', '4', '5'],
    ['1', '5s4', '5', '1'],
    ['1', '4', '5s4', '5'],
    ['1s2', '1', '4s2', '4'],
  ],
  minor: [
    ['1', '4', '5h', '1'],
    ['1', '6', '3', '7'],
    ['2', '5h', '1'],
    ['1', '7', '6', '5h'],
    ['1', '6', '4', '5h'],
    ['1', '4', '7', '3'],
    ['1', '4', '5', '1'],
    ['6', '7', '1'],
    ['1', '4', '5s4', '5h', '1'],
    ['1s2', '1', '6', '5s4', '5h'],
  ],
}

function accidental(n) {
  if (n === 2) return '𝄪'
  if (n === -2) return '𝄫'
  return n > 0 ? '♯'.repeat(n) : '♭'.repeat(-n)
}

function spell(letterIdx, pc) {
  let diff = (pc - LETTER_PC[letterIdx] + 12) % 12
  if (diff > 6) diff -= 12
  return LETTERS[letterIdx] + accidental(diff)
}

export function makeKey(tonic, mode) {
  const letter = LETTERS.indexOf(tonic[0])
  const tonicPc = (LETTER_PC[letter] + ACCIDENTAL_VALUE[tonic.slice(1)] + 12) % 12
  const build = (intervals) =>
    intervals.map((iv, i) => {
      const l = (letter + i) % 7
      const pc = (tonicPc + iv) % 12
      return { pc, name: spell(l, pc) }
    })
  const scale = build(SCALE_INTERVALS[mode])
  const harmonic =
    mode === 'minor' ? build(SCALE_INTERVALS.minor.map((iv, i) => (i === 6 ? iv + 1 : iv))) : scale
  const flats = scale.some((n) => n.name.includes('♭'))
  return { tonic, mode, tonicPc, scale, harmonic, flats }
}

const SHARP_ORDER = ['F', 'C', 'G', 'D', 'A', 'E', 'B']
const FLAT_ORDER = ['B', 'E', 'A', 'D', 'G', 'C', 'F']

/**
 * Key signature of a key: { type: 'sharp' | 'flat' | null, count, notes }, e.g. E♭ major ->
 * { type: 'flat', count: 3, notes: ['B♭', 'E♭', 'A♭'] }. Minor keys use their natural scale,
 * which shares the signature of the relative major.
 */
export function keySignature(key) {
  const sharps = key.scale.filter((n) => n.name.endsWith('♯')).length
  const flats = key.scale.filter((n) => n.name.endsWith('♭')).length
  if (sharps) return { type: 'sharp', count: sharps, notes: SHARP_ORDER.slice(0, sharps).map((l) => l + '♯') }
  if (flats) return { type: 'flat', count: flats, notes: FLAT_ORDER.slice(0, flats).map((l) => l + '♭') }
  return { type: null, count: 0, notes: [] }
}

/** Name a pitch class the way it is spelled in the key, if possible. */
export function pcName(pc, key) {
  const inKey = key.scale.find((n) => n.pc === pc) ?? key.harmonic.find((n) => n.pc === pc)
  if (inKey) return inKey.name
  return (key.flats ? FLAT_NAMES : SHARP_NAMES)[pc]
}

/**
 * Diatonic chord on a scale degree (0-based). `sus` (2 or 4) replaces the third with that scale step.
 * A suspended chord only gets a seventh when the result is a 7sus4; otherwise it stays a triad.
 */
export function buildChord(key, degree, { harmonic = false, seventh = false, sus = null } = {}) {
  const src = harmonic ? key.harmonic : key.scale
  const third = sus ? sus - 1 : 2
  const make = (withSeventh) => {
    const steps = withSeventh ? [0, third, 4, 6] : [0, third, 4]
    const tones = steps.map((k) => src[(degree + k) % 7])
    const intervals = tones
      .slice(1)
      .map((t) => (t.pc - tones[0].pc + 12) % 12)
      .sort((a, b) => a - b)
    return { tones, q: QUALITIES[intervals.join(',')] }
  }
  let { tones, q } = make(seventh)
  if (!q && sus && seventh) ({ tones, q } = make(false))
  const root = tones[0]
  const base = NUMERALS[degree]
  return {
    degree,
    numeral: (q.upper ? base : base.toLowerCase()) + q.numeral,
    name: root.name + q.suffix,
    root,
    tones,
    pcs: tones.map((t) => t.pc),
  }
}

function pick(list) {
  return list[Math.floor(Math.random() * list.length)]
}

const signature = (chunk) => chunk.map((c) => c.name).join(' ')

const RANDOM_CHUNK = 4

// Whether the next chord is a seventh chord; in 'mixed' each chord is picked at random.
const seventh = (chordType) => chordType === 'sevenths' || (chordType === 'mixed' && Math.random() < 0.5)

function generateOnce(key, { source, chordType }, previous) {
  if (source === 'progressions') {
    return pick(PROGRESSIONS[key.mode]).map((step) =>
      buildChord(key, parseInt(step, 10) - 1, {
        harmonic: step.endsWith('h'),
        sus: step.includes('s') ? Number(step.split('s')[1]) : null,
        seventh: seventh(chordType),
      }),
    )
  }
  // Random: start on the tonic only at the very beginning, never repeat a chord back to back.
  const degrees = []
  let last = previous ? previous[previous.length - 1].degree : null
  while (degrees.length < RANDOM_CHUNK) {
    const d = last == null ? 0 : Math.floor(Math.random() * 7)
    if (d !== last) degrees.push((last = d))
  }
  return degrees.map((d) => buildChord(key, d, { seventh: seventh(chordType) }))
}

/**
 * The next chunk of the endless chord stream (a whole progression, or a few random chords).
 * Avoids repeating the previous chunk when possible, and never repeats the chord just played:
 * a progression that starts on it continues from its second chord instead.
 */
function generateChunk(key, options, previous) {
  const prevSig = previous ? signature(previous) : null
  let chunk = generateOnce(key, options, previous)
  for (let i = 0; i < 8 && signature(chunk) === prevSig; i++) chunk = generateOnce(key, options, previous)
  if (previous && chunk[0].name === previous[previous.length - 1].name) chunk = chunk.slice(1)
  return chunk
}

/** At least `minCount` more chords continuing after `previous` (the last chunk generated). */
export function generateStream(key, options, previous, minCount) {
  const chords = []
  let last = previous
  while (chords.length < minCount) {
    last = generateChunk(key, options, last)
    chords.push(...last)
  }
  return { chords, lastChunk: last }
}

/** True when the held MIDI notes are exactly the chord's pitch classes (any voicing / doubling). */
export function chordMatches(held, chord) {
  if (held.size === 0) return false
  const pcs = new Set([...held].map((n) => n % 12))
  const target = new Set(chord.pcs)
  if (pcs.size !== target.size) return false
  for (const p of pcs) if (!target.has(p)) return false
  return true
}

/** Best-effort name of whatever triad / seventh chord is being held, e.g. "Am/C". */
export function identifyChord(held, key) {
  const pcs = [...new Set([...held].map((n) => n % 12))]
  if (pcs.length < 3 || pcs.length > 4) return null
  const bass = Math.min(...held) % 12
  // Prefer the interpretation whose root is in the bass.
  const roots = [bass, ...pcs.filter((p) => p !== bass)]
  for (const root of roots) {
    const intervals = pcs
      .filter((p) => p !== root)
      .map((p) => (p - root + 12) % 12)
      .sort((a, b) => a - b)
    const q = QUALITIES[intervals.join(',')]
    if (q) {
      const name = pcName(root, key) + q.suffix
      return bass === root ? name : `${name}/${pcName(bass, key)}`
    }
  }
  return null
}

export function noteLabel(midi) {
  return `${SHARP_NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`
}
