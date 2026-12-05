// Saved settings and practice times. Both modules read localStorage when loaded, so each test
// fills a fake localStorage first and then imports a fresh copy.
import { beforeEach, describe, expect, it, vi } from 'vitest'

let store
beforeEach(() => {
  store = new Map()
  vi.stubGlobal('localStorage', {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  })
  vi.resetModules()
})

describe('settings', () => {
  const load = async () => (await import('./settings.js')).loadSettings()

  it('uses the defaults when nothing is saved', async () => {
    const { DEFAULT_SETTINGS } = await import('./trainer.js')
    expect(await load()).toEqual({ settings: DEFAULT_SETTINGS, inputId: 'all' })
  })

  it('restores saved settings and the MIDI input', async () => {
    const { saveSettings } = await import('./settings.js')
    const { DEFAULT_SETTINGS } = await import('./trainer.js')
    const settings = {
      ...DEFAULT_SETTINGS,
      tonic: 'F♯',
      mode: 'minor',
      source: 'drill',
      drill: '2 5h 1',
      chordType: 'extended',
      voicing: 'smooth',
      rotate: 'fifths',
      rotateEvery: 4,
      helpWhenStuck: false,
    }
    saveSettings(settings, 'port-1')
    expect(await load()).toEqual({ settings, inputId: 'port-1' })
  })

  it('replaces invalid values with the defaults', async () => {
    const { DEFAULT_SETTINGS } = await import('./trainer.js')
    store.set(
      'chord-trainer-settings',
      JSON.stringify({
        settings: { chordType: 'ninths', rotateEvery: 3, showNames: 'yes', voicing: 'open', source: 'random' },
        inputId: 7,
      }),
    )
    const { settings, inputId } = await load()
    expect(settings).toEqual({ ...DEFAULT_SETTINGS, source: 'random' })
    expect(inputId).toBe('all')
  })

  it('rejects a tonic that is not a key of the saved mode', async () => {
    store.set('chord-trainer-settings', JSON.stringify({ settings: { tonic: 'D♯', mode: 'major' } }))
    const { settings } = await load()
    expect([settings.tonic, settings.mode]).toEqual(['C', 'major'])
  })

  it('survives unreadable storage', async () => {
    store.set('chord-trainer-settings', '{not json')
    const { DEFAULT_SETTINGS } = await import('./trainer.js')
    expect((await load()).settings).toEqual(DEFAULT_SETTINGS)
  })
})

describe('stats', () => {
  it('starts empty and records chord and key times', async () => {
    const stats = await import('./stats.js')
    expect(stats.getStats()).toEqual({ chords: {}, keys: {}, history: {} })
    stats.recordTime('G in C major', 'C major', 2000)
    expect(stats.getStats().chords['G in C major']).toEqual({ n: 1, avg: 2000 })
    expect(stats.getStats().keys['C major']).toEqual({ n: 1, avg: 2000 })
  })

  it('averages recent attempts and caps long pauses', async () => {
    const stats = await import('./stats.js')
    stats.recordTime('G in C major', 'C major', 1000)
    stats.recordTime('G in C major', 'C major', 3000)
    expect(stats.getStats().chords['G in C major']).toEqual({ n: 2, avg: 2000 })
    stats.recordTime('Am in C major', 'C major', 60000)
    expect(stats.getStats().chords['Am in C major'].avg).toBe(15000)
  })

  it('weights recent attempts once there are more than ten', async () => {
    const stats = await import('./stats.js')
    for (let i = 0; i < 30; i++) stats.recordTime('G in C major', 'C major', 5000)
    for (let i = 0; i < 10; i++) stats.recordTime('G in C major', 'C major', 1000)
    expect(stats.getStats().chords['G in C major'].avg).toBeLessThan(3000)
  })

  it('saves to localStorage and loads it back', async () => {
    let stats = await import('./stats.js')
    stats.recordTime('G in C major', 'C major', 1500)
    vi.resetModules()
    stats = await import('./stats.js')
    expect(stats.getStats().chords['G in C major']).toEqual({ n: 1, avg: 1500 })
  })

  it('drops chord times saved without a key', async () => {
    store.set(
      'chord-trainer-stats',
      JSON.stringify({ chords: { G: { n: 3, avg: 1000 }, 'G in C major': { n: 1, avg: 900 } }, keys: { 'C major': { n: 4, avg: 950 } } }),
    )
    const stats = await import('./stats.js')
    expect(Object.keys(stats.getStats().chords)).toEqual(['G in C major'])
    expect(stats.getStats().keys['C major'].n).toBe(4)
  })

  it('keeps a daily history per key', async () => {
    const stats = await import('./stats.js')
    const day1 = new Date(2026, 10, 30, 20, 0)
    const day2 = new Date(2026, 11, 1, 9, 0)
    stats.recordTime('G in C major', 'C major', 1000, day1)
    stats.recordTime('F in C major', 'C major', 3000, day1)
    stats.recordTime('D in G major', 'G major', 2000, day1)
    stats.recordTime('G in C major', 'C major', 1500, day2)
    expect(stats.dailyTimes(stats.getStats(), 'C major')).toEqual([
      { day: '2026-11-30', n: 2, avg: 2000 },
      { day: '2026-12-01', n: 1, avg: 1500 },
    ])
    expect(stats.dailyTimes(stats.getStats(), 'G major')).toEqual([{ day: '2026-11-30', n: 1, avg: 2000 }])
  })

  it('drops history older than a year', async () => {
    const stats = await import('./stats.js')
    stats.recordTime('G in C major', 'C major', 1000, new Date(2025, 0, 1))
    stats.recordTime('G in C major', 'C major', 1000, new Date(2026, 5, 1))
    expect(stats.dailyTimes(stats.getStats(), 'C major').map((d) => d.day)).toEqual(['2026-06-01'])
  })

  it('reads older saves without a history', async () => {
    store.set('chord-trainer-stats', JSON.stringify({ chords: {}, keys: { 'C major': { n: 1, avg: 900 } } }))
    const stats = await import('./stats.js')
    expect(stats.getStats().history).toEqual({})
  })

  it('notifies subscribers and resets', async () => {
    const stats = await import('./stats.js')
    const seen = vi.fn()
    const unsubscribe = stats.subscribe(seen)
    stats.recordTime('G in C major', 'C major', 1000)
    stats.resetStats()
    expect(seen).toHaveBeenCalledTimes(2)
    expect(stats.getStats()).toEqual({ chords: {}, keys: {}, history: {} })
    unsubscribe()
    stats.recordTime('G in C major', 'C major', 1000)
    expect(seen).toHaveBeenCalledTimes(2)
  })
})
