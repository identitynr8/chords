// Trainer state: held MIDI notes and an endless queue of chords to play.
import { chordMatches } from './theory.js'

export const DEFAULT_SETTINGS = {
  tonic: 'C',
  mode: 'major',
  source: 'progressions', // 'progressions' | 'drill' (one progression in every key) | 'random'
  drill: '', // id of the progression to drill (see progressionList); '' = the first one
  chordType: 'triads', // 'triads' | 'sevenths' | 'extended' | 'mixed'
  voicing: 'any', // 'any' | 'inversions' | 'smooth': whether a given bass note is required
  rotate: 'off', // 'off' | 'fifths' | 'random': change key every `rotateEvery` progressions
  rotateEvery: 2,
  focusWeak: false,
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

/**
 * `stream` is { chords, gen } from generateStream(); it must hold at least LOOKAHEAD + 1 chords.
 * Chord generation is random, so it happens outside the reducer and arrives in actions.
 */
function withQueue(state, stream) {
  let nextId = state.nextId
  const chords = stream.chords.map((chord) => ({ ...chord, id: nextId++ }))
  return { ...state, queue: chords, idx: 0, matched: false, nextId, gen: stream.gen }
}

export function initialState(settings, stream) {
  return withQueue(
    {
      settings,
      held: new Set(),
      nextId: 0,
    },
    stream,
  )
}

// Called on every key change. Once the current chord has been played correctly (`matched`),
// the page moves on to the next chord only when every key has been released.
function withHeld(state, held) {
  const next = { ...state, held }
  if (!state.matched || held.size > 0) return next

  let { queue, idx } = state
  idx += 1
  if (idx > HISTORY) {
    queue = queue.slice(idx - HISTORY)
    idx = HISTORY
  }
  return { ...next, queue, idx, matched: false }
}

// Called once the held keys have settled: marks the current chord as played if they form it.
// `more` continues the stream from state.gen; it is appended when upcoming chords run low.
function check(state, more) {
  const { held, queue, idx, matched } = state
  if (matched || held.size === 0 || !chordMatches(held, queue[idx])) return state

  let { nextId, gen } = state
  let next = queue
  if (next.length - (idx + 1) <= LOOKAHEAD && more) {
    next = [...next, ...more.chords.map((chord) => ({ ...chord, id: nextId++ }))]
    gen = more.gen
  }
  return { ...state, queue: next, nextId, gen, matched: true }
}

const add = (set, n) => new Set(set).add(n)
const remove = (set, n) => {
  const next = new Set(set)
  next.delete(n)
  return next
}

export function reducer(state, action) {
  switch (action.type) {
    case 'noteOn':
      return withHeld(state, add(state.held, action.note))
    case 'noteOff':
      return withHeld(state, remove(state.held, action.note))
    case 'allOff':
      return withHeld(state, new Set())
    case 'check':
      return check(state, action.more)
    case 'settings': {
      const next = { ...state, settings: action.settings }
      return action.stream ? withQueue(next, action.stream) : next
    }
    default:
      return state
  }
}
