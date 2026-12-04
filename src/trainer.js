// Trainer state: held MIDI notes and an endless queue of chords to play.
import { chordMatches } from './theory.js'

export const DEFAULT_SETTINGS = {
  tonic: 'C',
  mode: 'major',
  source: 'progressions', // 'progressions' | 'drill' (one progression in every key) | 'random'
  drill: '', // id of the progression to drill (see progressionList); '' = the first one
  chordType: 'triads', // 'triads' | 'sevenths' | 'extended' | 'mixed'
  voicing: 'any', // 'any' | 'inversions' | 'smooth': whether a given bass note is required
  style: 'block', // 'block' (all notes held together) | 'broken' (notes one after another)
  rotate: 'off', // 'off' | 'fifths' | 'random': change key every `rotateEvery` progressions
  rotateEvery: 2,
  showNames: true,
  highlightScale: false,
  helpWhenStuck: true,
}

// Notes of a chord never land at exactly the same moment, so a chord is only judged once
// the held keys have been steady for this long (the app dispatches 'check' after it).
export const SETTLE_MS = 80
// Chords kept before / after the current one. Three cards are visible (played, current, next);
// the outer ones are rendered invisible so cards can slide in and out.
export const HISTORY = 2
export const LOOKAHEAD = 2

/*
 * State: { settings, held, queue, idx, matched, nextId, gen, played, wrong }
 *   held    MIDI notes held down now
 *   matched the current chord has been played; the page moves on once every key is released
 *   played  broken chords: the chord's notes played so far (MIDI notes, kept after release)
 *   wrong   broken chords: held notes that were wrong (not in the chord, or not the bass first)
 */

const EMPTY = new Set()
const fresh = { matched: false, played: EMPTY, wrong: EMPTY }

/**
 * `stream` is { chords, gen } from generateStream(); it must hold at least LOOKAHEAD + 1 chords.
 * Chord generation is random, so it happens outside the reducer and arrives in actions.
 */
function withQueue(state, stream) {
  let nextId = state.nextId
  const chords = stream.chords.map((chord) => ({ ...chord, id: nextId++ }))
  return { ...state, ...fresh, queue: chords, idx: 0, nextId, gen: stream.gen }
}

export function initialState(settings, stream) {
  return withQueue({ settings, held: EMPTY, nextId: 0 }, stream)
}

// Moves on to the next chord, keeping HISTORY played chords in the queue.
function advance(state) {
  let { queue, idx } = state
  idx += 1
  if (idx > HISTORY) {
    queue = queue.slice(idx - HISTORY)
    idx = HISTORY
  }
  return { ...state, ...fresh, queue, idx }
}

// Called on every key change. Once the current chord has been played correctly (`matched`),
// the page moves on to the next chord only when every key has been released.
function withHeld(state, held) {
  const next = { ...state, held }
  if (!state.matched || held.size > 0) return next
  return advance(next)
}

const pcsOf = (notes) => new Set([...notes].map((n) => n % 12))

// Broken chords: a new note joins the notes played so far if it belongs to the chord (and, when a
// bass note is asked for, the first note is that bass note). A wrong note is only marked (red while
// held): the correct notes played so far still count.
function brokenNoteOn(state, note) {
  const chord = state.queue[state.idx]
  if (state.matched) return state
  const pc = note % 12
  const first = state.played.size === 0
  const ok = chord.pcs.includes(pc) && !(first && chord.bass && pc !== chord.bass.pc)
  if (!ok) return { ...state, wrong: add(state.wrong, note) }
  return { ...state, played: add(state.played, note) }
}

// Broken chords are complete once every chord tone has been played.
const brokenComplete = (state) => {
  const pcs = pcsOf(state.played)
  return state.queue[state.idx].pcs.every((pc) => pcs.has(pc))
}

// Called once the keys have settled: marks the current chord as played if they form it (block
// chords), or once all its notes have been played (broken chords; if every key is already
// released by then, moves straight on). `more` continues the stream from state.gen; it is
// appended when upcoming chords run low.
function check(state, more) {
  const { held, queue, idx, matched } = state
  const broken = state.settings.style === 'broken'
  if (matched) return state
  if (broken ? !brokenComplete(state) : held.size === 0 || !chordMatches(held, queue[idx])) return state

  let { nextId, gen } = state
  let next = queue
  if (next.length - (idx + 1) <= LOOKAHEAD && more) {
    next = [...next, ...more.chords.map((chord) => ({ ...chord, id: nextId++ }))]
    gen = more.gen
  }
  const played = { ...state, queue: next, nextId, gen, matched: true }
  return broken && held.size === 0 ? advance(played) : played
}

const add = (set, n) => new Set(set).add(n)
const remove = (set, n) => {
  const next = new Set(set)
  next.delete(n)
  return next
}

// Once the current chord has been played, you don't have to let go of every key to move on (with a
// smooth bass line you often keep the bass note down): pressing a key that isn't in the chord, or
// (block chords) letting go of keys so that the ones still held form the next chord, moves on too.
function movesOn(state, held, note) {
  if (!state.matched || held.size === 0) return false
  const chord = state.queue[state.idx]
  if (note != null) return !chord.pcs.includes(note % 12)
  const next = state.queue[state.idx + 1]
  return state.settings.style !== 'broken' && next && !chordMatches(held, chord) && chordMatches(held, next)
}

export function reducer(state, action) {
  switch (action.type) {
    case 'noteOn': {
      const held = add(state.held, action.note)
      let next = movesOn(state, held, action.note) ? advance(state) : state
      if (state.settings.style === 'broken') next = brokenNoteOn(next, action.note)
      return withHeld(next, held)
    }
    case 'noteOff': {
      const held = remove(state.held, action.note)
      const next = { ...state, wrong: remove(state.wrong, action.note) }
      return movesOn(state, held) ? { ...advance(next), held } : withHeld(next, held)
    }
    case 'allOff':
      return withHeld({ ...state, wrong: EMPTY }, EMPTY)
    case 'check':
      return check(state, action.more)
    case 'settings': {
      const next = { ...state, played: EMPTY, wrong: EMPTY, settings: action.settings }
      return action.stream ? withQueue(next, action.stream) : next
    }
    default:
      return state
  }
}
