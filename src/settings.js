// Settings saved in localStorage, so the page comes back as it was (including the key being
// played) after a refresh.
import { CIRCLE_OF_FIFTHS } from './theory.js'
import { DEFAULT_SETTINGS } from './trainer.js'

const STORAGE_KEY = 'chord-trainer-settings'

// Allowed values of the settings that are choices; the rest are checked by type only.
const CHOICES = {
  mode: ['major', 'minor'],
  source: ['progressions', 'drill', 'random'],
  voicing: ['any', 'inversions', 'smooth'],
  style: ['block', 'broken'],
  chordType: ['triads', 'sevenths', 'extended', 'mixed'],
  rotate: ['off', 'fifths', 'random'],
  rotateEvery: [1, 2, 4, 8],
}

const valid = (name, value) =>
  CHOICES[name] ? CHOICES[name].includes(value) : typeof value === typeof DEFAULT_SETTINGS[name]

/** Saved settings and MIDI input, with anything missing or invalid replaced by the default. */
export function loadSettings() {
  let saved = {}
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? {}
  } catch {
    // unreadable: use the defaults
  }
  const settings = { ...DEFAULT_SETTINGS }
  for (const name of Object.keys(DEFAULT_SETTINGS)) {
    if (name in (saved.settings ?? {}) && valid(name, saved.settings[name])) settings[name] = saved.settings[name]
  }
  const tonics = CIRCLE_OF_FIFTHS.map((k) => (settings.mode === 'major' ? k.major : k.minor))
  if (!tonics.includes(settings.tonic)) Object.assign(settings, { tonic: DEFAULT_SETTINGS.tonic, mode: DEFAULT_SETTINGS.mode })
  const inputId = typeof saved.inputId === 'string' ? saved.inputId : 'all'
  return { settings, inputId }
}

export function saveSettings(settings, inputId) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ settings, inputId }))
  } catch {
    // storage full or disabled: settings last for this visit only
  }
}
