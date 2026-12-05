// Practice times, kept in localStorage: how long each chord (per key, e.g. "G in C major") and each
// key takes to play, from the moment the chord becomes current until it is played correctly.
// `history` keeps each key's total per day, to show progress over time.

const STORAGE_KEY = 'chord-trainer-stats'
const MAX_MS = 15000 // longer than this probably means a break, not a slow chord
const WINDOW = 10 // the average follows roughly the last 10 attempts

const HISTORY_DAYS = 365 // days of history kept

const EMPTY = { chords: {}, keys: {}, history: {} }

/** Local date as YYYY-MM-DD (sorts by date). */
export const dayOf = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY))
    if (saved?.chords && saved?.keys) {
      // Older saves timed chords by name alone ("G"); those can't be split by key, so drop them.
      const chords = Object.fromEntries(Object.entries(saved.chords).filter(([id]) => id.includes(' in ')))
      return { ...saved, chords, history: saved.history ?? {} }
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

// Adds one attempt to the key's total for the day, dropping days older than HISTORY_DAYS.
function addToHistory(history, keyName, ms, now) {
  const day = dayOf(now)
  const oldest = dayOf(new Date(now.getTime() - HISTORY_DAYS * 86400000))
  const kept = Object.fromEntries(Object.entries(history).filter(([d]) => d >= oldest))
  const entry = kept[day]?.[keyName] ?? { n: 0, total: 0 }
  return { ...kept, [day]: { ...kept[day], [keyName]: { n: entry.n + 1, total: entry.total + Math.round(ms) } } }
}

/** `chordId` is the chord in its key (see chordKey in theory.js); `keyName` the key alone. */
export function recordTime(chordId, keyName, ms, now = new Date()) {
  const t = Math.min(ms, MAX_MS)
  save({
    chords: { ...stats.chords, [chordId]: update(stats.chords[chordId], t) },
    keys: { ...stats.keys, [keyName]: update(stats.keys[keyName], t) },
    history: addToHistory(stats.history, keyName, t, now),
  })
}

/** Average time per day in one key, oldest first: [{ day, n, avg }]. */
export function dailyTimes(stats, keyName) {
  return Object.entries(stats.history)
    .filter(([, keys]) => keys[keyName])
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([day, keys]) => ({ day, n: keys[keyName].n, avg: keys[keyName].total / keys[keyName].n }))
}

export const resetStats = () => save(EMPTY)
