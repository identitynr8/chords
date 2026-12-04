// Trainer state: held notes (MIDI + clicked) and an endless queue of chords to play.
import { chordMatches } from './theory.js'

export const DEFAULT_SETTINGS = {
  tonic: 'C',
  mode: 'major',
  source: 'progressions',
  sevenths: false,
  showNames: true,
  showHints: false,
  rootInBass: false,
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
  return { ...state, queue: chords, idx: 0, nextId, lastChunk: stream.lastChunk }
}

export function initialState(stream) {
  return withQueue(
    {
      settings: DEFAULT_SETTINGS,
      midiHeld: new Set(),
      virtualHeld: new Set(),
      held: new Set(),
      nextId: 0,
      // Pitch classes of the chord just matched: it must be released before the next match counts.
      release: null,
      played: 0,
    },
    stream,
  )
}

// Called on every key change: tracks held notes and lifts the release lock.
function withHeld(state, midiHeld, virtualHeld) {
  const held = new Set([...midiHeld, ...virtualHeld])
  let { release } = state
  // After a match the lock holds until all keys are up or a note outside that chord is
  // pressed, so lifting and re-pressing one finger doesn't count a repeated chord.
  if (release && (held.size === 0 || [...held].some((n) => !release.includes(n % 12)))) {
    release = null
  }
  return { ...state, midiHeld, virtualHeld, held, release }
}

// Called once the held keys have settled: moves on if they form the expected chord.
// `more` continues the stream after state.lastChunk and is used when the queue runs low.
function check(state, more) {
  const { held, queue, settings, release } = state
  const target = queue[state.idx]
  if (release || held.size === 0 || !chordMatches(held, target, settings.rootInBass)) return state

  let idx = state.idx + 1
  let { nextId, lastChunk } = state
  let next = queue
  if (next.length - idx <= LOOKAHEAD && more) {
    next = [...next, ...more.chords.map((chord) => ({ ...chord, id: nextId++ }))]
    lastChunk = more.lastChunk
  }
  if (idx > HISTORY) {
    next = next.slice(idx - HISTORY)
    idx = HISTORY
  }
  return {
    ...state,
    queue: next,
    idx,
    nextId,
    lastChunk,
    release: target.pcs,
    played: state.played + 1,
  }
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
