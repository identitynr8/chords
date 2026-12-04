// Trainer state: held notes (MIDI + clicked) and an endless queue of chords to play.
import { chordMatches } from './theory.js'

export const DEFAULT_SETTINGS = {
  tonic: 'C',
  mode: 'major',
  source: 'progressions',
  sevenths: false,
  showNames: true,
  showHints: false,
}

// Notes of a chord never land at exactly the same moment, so a chord is only judged once
// the held keys have been steady for this long (the app dispatches 'check' after it).
export const SETTLE_MS = 80
// Chords kept visible before / after the current one.
export const HISTORY = 2
export const LOOKAHEAD = 3

/**
 * `stream` is { chords, lastChunk } from generateStream(); it must hold at least LOOKAHEAD + 1 chords.
 * Chord generation is random, so it happens outside the reducer and arrives in actions.
 */
function withQueue(state, stream) {
  let nextId = state.nextId
  const chords = stream.chords.map((chord) => ({ ...chord, id: nextId++ }))
  return { ...state, queue: chords, idx: 0, matched: false, nextId, lastChunk: stream.lastChunk }
}

export function initialState(stream) {
  return withQueue(
    {
      settings: DEFAULT_SETTINGS,
      midiHeld: new Set(),
      virtualHeld: new Set(),
      held: new Set(),
      nextId: 0,
    },
    stream,
  )
}

// Called on every key change. Once the current chord has been played correctly (`matched`),
// the page moves on to the next chord only when every key has been released.
function withHeld(state, midiHeld, virtualHeld) {
  const held = new Set([...midiHeld, ...virtualHeld])
  const next = { ...state, midiHeld, virtualHeld, held }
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
// `more` continues the stream after state.lastChunk; it is appended when upcoming chords run low.
function check(state, more) {
  const { held, queue, idx, matched } = state
  if (matched || held.size === 0 || !chordMatches(held, queue[idx])) return state

  let { nextId, lastChunk } = state
  let next = queue
  if (next.length - (idx + 1) <= LOOKAHEAD && more) {
    next = [...next, ...more.chords.map((chord) => ({ ...chord, id: nextId++ }))]
    lastChunk = more.lastChunk
  }
  return { ...state, queue: next, nextId, lastChunk, matched: true }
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
      return withHeld(state, add(state.midiHeld, action.note), state.virtualHeld)
    case 'noteOff':
      return withHeld(state, remove(state.midiHeld, action.note), state.virtualHeld)
    case 'allOff':
      return withHeld(state, new Set(), state.virtualHeld)
    case 'toggleVirtual': {
      const v = state.virtualHeld
      const next = v.has(action.note) ? remove(v, action.note) : add(v, action.note)
      return withHeld(state, state.midiHeld, next)
    }
    case 'clearVirtual':
      return withHeld(state, state.midiHeld, new Set())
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
