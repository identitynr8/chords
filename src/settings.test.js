// Saved settings. The module reads localStorage when loaded, so each test fills a fake
// localStorage first and then imports a fresh copy.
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
