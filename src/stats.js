// Practice times, kept in localStorage: how long each chord (per key, e.g. "G in C major") and each
// key takes to play, from the moment the chord becomes current until it is played correctly.

const STORAGE_KEY = 'chord-trainer-stats'
const MAX_MS = 15000 // longer than this probably means a break, not a slow chord
const WINDOW = 10 // the average follows roughly the last 10 attempts

const EMPTY = { chords: {}, keys: {} }

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY))
    if (saved?.chords && saved?.keys) {
      // Older saves timed chords by name alone ("G"); those can't be split by key, so drop them.
      const chords = Object.fromEntries(Object.entries(saved.chords).filter(([id]) => id.includes(' in ')))
      return { ...saved, chords }
    }
  } catch {
    // unreadable: start again
  }
  return EMPTY
}

let stats = load()
const listeners = new Set()

function save(next) {
  stats = next
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stats))
  } catch {
    // storage full or disabled: keep the stats for this visit only
  }
  listeners.forEach((fn) => fn())
}

const update = (entry, ms) => {
  const n = (entry?.n ?? 0) + 1
  const avg = entry ? entry.avg + (ms - entry.avg) / Math.min(n, WINDOW) : ms
  return { n, avg: Math.round(avg) }
}

export function subscribe(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export const getStats = () => stats

/** `chordId` is the chord in its key (see chordKey in theory.js); `keyName` the key alone. */
export function recordTime(chordId, keyName, ms) {
  const t = Math.min(ms, MAX_MS)
  save({
    chords: { ...stats.chords, [chordId]: update(stats.chords[chordId], t) },
    keys: { ...stats.keys, [keyName]: update(stats.keys[keyName], t) },
  })
}

export const resetStats = () => save(EMPTY)
