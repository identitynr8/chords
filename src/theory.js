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
  // Added-note and ninth chords.
  '4,7,9': { suffix: '6', upper: true, numeral: '6' },
  '3,7,9': { suffix: 'm6', upper: false, numeral: '6' },
  '2,4,7': { suffix: 'add9', upper: true, numeral: 'add9' },
  '2,3,7': { suffix: 'm(add9)', upper: false, numeral: '(add9)' },
  '2,4,7,11': { suffix: 'maj9', upper: true, numeral: 'maj9' },
  '2,4,7,10': { suffix: '9', upper: true, numeral: '9' },
  '2,3,7,10': { suffix: 'm9', upper: false, numeral: '9' },
}

/*
 * Progressions. Each step is a scale degree (1-based) with optional modifiers:
 *   "5h"  chord from harmonic minor (raised 7th), e.g. V in a minor key
 *   "5s4" suspended chord (sus2 / sus4), usually resolving to the plain chord
 *   "p7"  borrowed from the parallel key (major <-> minor), e.g. ♭VII or iv in a major key
 *   "V/5" secondary dominant (always a 7th chord) of that degree, e.g. V7/V (D7 in C major)
 * `name` is the progression's common name, if it has one.
 */
const PROGRESSIONS = {
  major: [
    { name: 'Primary chords', steps: ['1', '4', '5', '1'] },
    { name: 'Pop progression', steps: ['1', '5', '6', '4'] },
    { steps: ['2', '5', '1'] },
    { name: '50s progression', steps: ['1', '6', '4', '5'] },
    { steps: ['6', '4', '1', '5'] },
    { steps: ['1', '4', '6', '5'] },
    { name: 'Turnaround', steps: ['1', '6', '2', '5'] },
    { name: 'Circle progression', steps: ['3', '6', '2', '5', '1'] },
    { steps: ['4', '5', '3', '6'] },
    { steps: ['1', '3', '4', '5'] },
    { name: 'Suspended dominant', steps: ['1', '5s4', '5', '1'] },
    { steps: ['1', '4', '5s4', '5'] },
    { steps: ['1s2', '1', '4s2', '4'] },
    // Borrowed from the parallel minor.
    { name: 'Mixolydian ♭VII', steps: ['1', 'p7', '4', '1'] },
    { name: 'Minor plagal cadence', steps: ['1', '4', 'p4', '1'] },
    { name: 'Aeolian cadence', steps: ['1', 'p6', 'p7', '1'] },
    { name: 'Borrowed ♭III', steps: ['1', 'p3', '4', '1'] },
    // Secondary dominants.
    { name: 'Secondary dominant', steps: ['1', 'V/5', '5', '1'] },
    { name: 'Secondary dominant', steps: ['1', 'V/6', '6', '4'] },
    { name: 'Secondary dominant', steps: ['1', 'V/2', '2', '5', '1'] },
    { name: 'Secondary dominant', steps: ['1', 'V/4', '4', '5'] },
  ],
  minor: [
    { name: 'Primary chords', steps: ['1', '4', '5h', '1'] },
    { steps: ['1', '6', '3', '7'] },
    { name: 'Minor ii–V–i', steps: ['2', '5h', '1'] },
    { name: 'Andalusian cadence', steps: ['1', '7', '6', '5h'] },
    { steps: ['1', '6', '4', '5h'] },
    { steps: ['1', '4', '7', '3'] },
    { name: 'Natural minor', steps: ['1', '4', '5', '1'] },
    { name: 'Aeolian cadence', steps: ['6', '7', '1'] },
    { name: 'Suspended dominant', steps: ['1', '4', '5s4', '5h', '1'] },
    { steps: ['1s2', '1', '6', '5s4', '5h'] },
    { name: 'Leading-tone chord', steps: ['1', '4', '7h', '1'] },
    // Borrowed from the parallel major.
    { name: 'Dorian IV', steps: ['1', 'p4', '1', '5h'] },
    { name: 'Picardy third', steps: ['1', '4', '5h', 'p1'] },
    // Secondary dominants.
    { name: 'Secondary dominant', steps: ['1', 'V/4', '4', '5h'] },
    { name: 'Secondary dominant', steps: ['1', 'V/3', '3', '6'] },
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
  const parallel = build(SCALE_INTERVALS[mode === 'major' ? 'minor' : 'major'])
  const flats = scale.some((n) => n.name.includes('♭'))
  return { tonic, mode, tonicPc, scale, harmonic, parallel, flats }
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
  const inKey = [key.scale, key.harmonic, key.parallel].map((s) => s.find((n) => n.pc === pc)).find(Boolean)
  if (inKey) return inKey.name
  return (key.flats ? FLAT_NAMES : SHARP_NAMES)[pc]
}

// Extra scale steps above the root for extended chords: 6, add9 and 9 (7th + 9th).
const EXTENSIONS = [[5], [1], [6, 1]]

function qualityOf(tones) {
  const intervals = tones
    .slice(1)
    .map((t) => (t.pc - tones[0].pc + 12) % 12)
    .sort((a, b) => a - b)
  return QUALITIES[intervals.join(',')]
}

// Roman numeral for a chord on `degree`. In major keys a root outside the major scale gets ♭ or ♯
// (♭VII); minor keys are written relative to their own scale, as usual (VII, VI, vii°).
function numeralFor(key, degree, root, q) {
  let prefix = ''
  if (key.mode === 'major') {
    const diff = (root.pc - key.scale[degree].pc + 12) % 12
    if (diff === 11) prefix = '♭'
    if (diff === 1) prefix = '♯'
  }
  const base = NUMERALS[degree]
  return prefix + (q.upper ? base : base.toLowerCase()) + q.numeral
}

function chordFrom(key, degree, tones, q, numeral = numeralFor(key, degree, tones[0], q)) {
  return { degree, numeral, name: tones[0].name + q.suffix, root: tones[0], tones, pcs: tones.map((t) => t.pc) }
}

const shuffle = (list) => list.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1])

/**
 * Chord on a scale degree (0-based), stacked in thirds from the key's scale.
 *   variant  'triad' | 'seventh' | 'extended' (a random 6, add9 or 9 chord that fits the scale)
 *   harmonic take the notes from harmonic minor
 *   parallel take the notes from the parallel key (borrowed chord)
 *   sus      2 or 4: replace the third with that scale step
 * In a minor key, borrowed chords are always triads.
 * A variant that does not give a known chord falls back to the seventh chord, then to the triad
 * (e.g. a sus2 chord stays a triad, a sus4 with a seventh becomes a 7sus4).
 */
export function buildChord(key, degree, { variant = 'triad', harmonic = false, parallel = false, sus = null } = {}) {
  const src = parallel ? key.parallel : harmonic ? key.harmonic : key.scale
  // Chords borrowed into a minor key (Dorian IV, Picardy third) are used as plain triads.
  if (parallel && key.mode === 'minor') variant = 'triad'
  const base = [0, sus ? sus - 1 : 2, 4]
  const candidates = []
  if (variant === 'extended' && !sus) candidates.push(...shuffle(EXTENSIONS).map((extra) => [...base, ...extra]))
  if (variant !== 'triad') candidates.push([...base, 6])
  candidates.push(base)
  for (const steps of candidates) {
    const tones = steps.map((k) => src[(degree + k) % 7])
    const q = qualityOf(tones)
    if (q) return chordFrom(key, degree, tones, q)
  }
  throw new Error(`No chord on degree ${degree + 1} of ${key.tonic} ${key.mode}`)
}

/**
 * Secondary dominant of the chord on `target` (0-based degree): V7/V, V7/ii, … Always a dominant
 * seventh: as a plain triad V/IV would just be I again.
 */
export function buildSecondary(key, target) {
  const goal = key.scale[target]
  const letter = (LETTERS.indexOf(goal.name[0]) + 4) % 7
  const rootPc = (goal.pc + 7) % 12
  const shape = [[0, 0], [2, 4], [4, 7], [6, 10]]
  const tones = shape.map(([l, semis]) => {
    const pc = (rootPc + semis) % 12
    return { pc, name: spell((letter + l) % 7, pc) }
  })
  const q = qualityOf(tones)
  const numeral = `V${q.numeral}/${buildChord(key, target).numeral}`
  return chordFrom(key, (target + 4) % 7, tones, q, numeral)
}

/** The chord for one progression step (see PROGRESSIONS for the notation). */
export function chordForStep(key, step, variant) {
  if (step.startsWith('V/')) return buildSecondary(key, Number(step.slice(2)) - 1)
  const parallel = step.startsWith('p')
  const s = parallel ? step.slice(1) : step
  return buildChord(key, parseInt(s, 10) - 1, {
    variant,
    parallel,
    harmonic: s.endsWith('h'),
    sus: s.includes('s') ? Number(s.split('s')[1]) : null,
  })
}

function pick(list) {
  return list[Math.floor(Math.random() * list.length)]
}

// Weighted random choice; weights are positive numbers.
function pickWeighted(list, weightOf) {
  const weights = list.map(weightOf)
  let r = Math.random() * weights.reduce((a, b) => a + b, 0)
  for (let i = 0; i < list.length; i++) if ((r -= weights[i]) <= 0) return list[i]
  return list[list.length - 1]
}

// With "focus on weak spots", things are picked in proportion to the square of their average time,
// so a chord that takes twice as long comes up four times as often. Unpractised ones count as slow.
const UNPRACTISED_MS = 3000
const slowness = (entry) => (entry?.avg ?? UNPRACTISED_MS) ** 2

const signature = (chunk) => chunk.map((c) => c.name).join(' ')

const RANDOM_CHUNK = 4

// Variant of the next chord; in 'mixed' each chord is picked at random.
const VARIANTS = { triads: 'triad', sevenths: 'seventh', extended: 'extended' }
const variantFor = (chordType) => VARIANTS[chordType] ?? pick(Object.values(VARIANTS))

function generateOnce(key, { source, chordType, focusWeak }, previous, stats) {
  const chordWeight = (chord) => slowness(stats?.chords[chordKey(chord.name, key.tonic, key.mode)])
  if (source === 'progressions') {
    const options = PROGRESSIONS[key.mode].map((prog) => ({
      prog,
      chords: prog.steps.map((step) => chordForStep(key, step, variantFor(chordType))),
    }))
    const mean = (chords) => chords.reduce((sum, c) => sum + chordWeight(c), 0) / chords.length
    const { prog, chords } = focusWeak && stats ? pickWeighted(options, (o) => mean(o.chords)) : pick(options)
    const numerals = chords.map((c) => c.numeral)
    return chords.map((chord, step) => ({ ...chord, progression: { name: prog.name ?? null, numerals, step } }))
  }
  // Random: start on the tonic only at the very beginning, never repeat a chord back to back.
  const chords = []
  let last = previous ? previous[previous.length - 1].name : null
  while (chords.length < RANDOM_CHUNK) {
    const all = [0, 1, 2, 3, 4, 5, 6].map((d) => buildChord(key, d, { variant: variantFor(chordType) }))
    const allowed = last == null && !previous ? [all[0]] : all.filter((c) => c.name !== last)
    const chord = focusWeak && stats ? pickWeighted(allowed, chordWeight) : pick(allowed)
    chords.push(chord)
    last = chord.name
  }
  return chords.map((chord) => ({ ...chord, progression: null }))
}

/**
 * The next chunk of the endless chord stream (a whole progression, or a few random chords).
 * Avoids repeating the previous chunk when possible, and never repeats the chord just played:
 * a progression that starts on it continues from its second chord instead.
 */
function generateChunk(key, options, previous, stats) {
  const prevSig = previous ? signature(previous) : null
  let chunk = generateOnce(key, options, previous, stats)
  for (let i = 0; i < 8 && signature(chunk) === prevSig; i++) chunk = generateOnce(key, options, previous, stats)
  if (previous && chunk[0].name === previous[previous.length - 1].name) chunk = chunk.slice(1)
  return chunk
}

/** Keys of one mode in circle-of-fifths order. */
const keysOf = (mode) => CIRCLE_OF_FIFTHS.map((k) => (mode === 'major' ? k.major : k.minor))

export const keyName = (tonic, mode) => `${tonic} ${mode}`

/** Stats id of a chord in a key: the same chord is timed separately in each key, e.g. "G in C major". */
export const chordKey = (name, tonic, mode) => `${name} in ${keyName(tonic, mode)}`

// The key to move to when rotating: the next one clockwise round the circle of fifths, or a
// random other key of the same mode (weighted towards slow keys with "focus on weak spots").
function nextKey({ tonic, mode }, { rotate, focusWeak }, stats) {
  const keys = keysOf(mode)
  if (rotate === 'fifths') return { tonic: keys[(keys.indexOf(tonic) + 1) % 12], mode }
  const others = keys.filter((k) => k !== tonic)
  const next = focusWeak && stats ? pickWeighted(others, (k) => slowness(stats.keys[keyName(k, mode)])) : pick(others)
  return { tonic: next, mode }
}

/** Generator state for a stream starting in the given key. */
export const startGenerator = (tonic, mode) => ({ tonic, mode, inKey: 0, lastChunk: null })

/**
 * At least `minCount` more chords, continuing from generator state `gen`. `options` are the
 * settings (source, chordType, rotate, rotateEvery, focusWeak); `stats` the practice times.
 * Each chord carries its key (tonic, mode), `newKey` on the first chord after a key change, and
 * `progression` ({ name, numerals, step }) when it is part of a progression.
 */
export function generateStream(options, gen, minCount, stats) {
  const chords = []
  while (chords.length < minCount) {
    let { tonic, mode, inKey } = gen
    let newKey = false
    if (options.rotate !== 'off' && inKey >= options.rotateEvery) {
      ;({ tonic, mode } = nextKey(gen, options, stats))
      inKey = 0
      newKey = true
    }
    const chunk = generateChunk(makeKey(tonic, mode), options, gen.lastChunk, stats).map((chord, i) => ({
      ...chord,
      tonic,
      mode,
      newKey: newKey && i === 0,
    }))
    chords.push(...chunk)
    gen = { tonic, mode, inKey: inKey + 1, lastChunk: chunk }
  }
  return { chords, gen }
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

/** Best-effort name of whatever chord is being held, e.g. "Am/C". */
export function identifyChord(held, key) {
  const pcs = [...new Set([...held].map((n) => n % 12))]
  if (pcs.length < 3 || pcs.length > 5) return null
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
