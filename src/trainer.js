// Trainer state: held notes (MIDI + clicked), current chord sequence and progress.
import { chordMatches } from './theory.js'

export const DEFAULT_SETTINGS = {
  tonic: 'C',
  mode: 'major',
  source: 'progressions',
  length: 4,
  sevenths: false,
  showNames: true,
  showHints: false,
  rootInBass: false,
}

const freshRound = (seq) => ({ seq, idx: 0, startedAt: null, finishedAt: null })

export function initialState(seq) {
  return {
    settings: DEFAULT_SETTINGS,
    midiHeld: new Set(),
    virtualHeld: new Set(),
    held: new Set(),
    round: freshRound(seq),
    // Pitch classes of the chord just matched: it must be released before the next match counts.
    release: null,
    stats: { completed: 0, best: null },
  }
}

// Notes of a chord never land at exactly the same moment, so a chord is only judged once
// the held keys have been steady for this long (the app dispatches 'check' after it).
export const SETTLE_MS = 80

// Called on every key change: tracks held notes, starts the timer and lifts the release lock.
function withHeld(state, midiHeld, virtualHeld, time) {
  const held = new Set([...midiHeld, ...virtualHeld])
  let { release, round } = state
  // After a match the lock holds until all keys are up or a note outside that chord is
  // pressed, so lifting and re-pressing one finger doesn't count a repeated chord.
  if (release && (held.size === 0 || [...held].some((n) => !release.includes(n % 12)))) {
    release = null
  }
  if (held.size > 0 && round.startedAt == null && round.finishedAt == null) {
    round = { ...round, startedAt: time }
  }
  return { ...state, midiHeld, virtualHeld, held, release, round }
}

// Called once the held keys have settled: advances if they form the expected chord.
function check(state, time) {
  const { held, round, settings, release } = state
  if (release || held.size === 0 || round.finishedAt != null) return state
  const target = round.seq[round.idx]
  if (!chordMatches(held, target, settings.rootInBass)) return state

  const idx = round.idx + 1
  const done = idx >= round.seq.length
  let { stats } = state
  if (done) {
    const t = time - round.startedAt
    stats = { completed: stats.completed + 1, best: stats.best == null ? t : Math.min(stats.best, t) }
  }
  return {
    ...state,
    release: target.pcs,
    stats,
    round: { ...round, idx, finishedAt: done ? time : null },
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
      return withHeld(state, add(state.midiHeld, action.note), state.virtualHeld, action.time)
    case 'noteOff':
      return withHeld(state, remove(state.midiHeld, action.note), state.virtualHeld, action.time)
    case 'allOff':
      return withHeld(state, new Set(), state.virtualHeld, action.time)
    case 'toggleVirtual': {
      const v = state.virtualHeld
      const next = v.has(action.note) ? remove(v, action.note) : add(v, action.note)
      return withHeld(state, state.midiHeld, next, action.time)
    }
    case 'clearVirtual':
      return withHeld(state, state.midiHeld, new Set(), action.time)
    case 'check':
      return check(state, action.time)
    case 'settings':
      return {
        ...state,
        settings: action.settings,
        round: action.seq ? freshRound(action.seq) : state.round,
        stats: action.seq ? { completed: 0, best: null } : state.stats,
      }
    case 'newSequence':
      return { ...state, round: freshRound(action.seq) }
    case 'restart':
      return { ...state, round: freshRound(state.round.seq) }
    default:
      return state
  }
}
