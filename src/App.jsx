import { useCallback, useEffect, useMemo, useReducer, useState } from 'react'
import './App.css'
import { Keyboard } from './Keyboard'
import { useMidi } from './useMidi'
import { MODES, generateSequence, hintVoicing, identifyChord, makeKey, noteLabel, tonicPc } from './theory'
import { DEFAULT_SETTINGS, SETTLE_MS, initialState, reducer } from './trainer'

const formatTime = (ms) => `${(ms / 1000).toFixed(1)} s`

export default function App() {
  const [inputId, setInputId] = useState('all')
  const [state, dispatch] = useReducer(reducer, null, () =>
    initialState(generateSequence(makeKey(DEFAULT_SETTINGS.tonic, DEFAULT_SETTINGS.mode), DEFAULT_SETTINGS)),
  )
  const { settings, round, stats, held, virtualHeld } = state
  const send = useCallback((action) => dispatch({ ...action, time: performance.now() }), [])
  const midi = useMidi(inputId, send)
  const key = useMemo(() => makeKey(settings.tonic, settings.mode), [settings.tonic, settings.mode])

  function updateSettings(patch) {
    const next = { ...settings, ...patch }
    if (patch.mode && patch.mode !== settings.mode) {
      // Keep the same tonic pitch, respelled for the new mode (e.g. D♭ major -> C♯ minor).
      const pc = tonicPc(settings.tonic)
      next.tonic = MODES[patch.mode].tonics.find((t) => tonicPc(t) === pc)
    }
    const regenerate = ['tonic', 'mode', 'source', 'length', 'sevenths'].some((k) => k in patch)
    const seq = regenerate ? generateSequence(makeKey(next.tonic, next.mode), next, round.seq) : null
    dispatch({ type: 'settings', settings: next, seq })
  }

  const nextSequence = useCallback(
    () => dispatch({ type: 'newSequence', seq: generateSequence(key, settings, round.seq) }),
    [key, settings, round.seq],
  )
  const restart = () => dispatch({ type: 'restart' })

  // Judge the chord once the held keys stop changing.
  useEffect(() => {
    if (held.size === 0) return
    const id = setTimeout(() => send({ type: 'check' }), SETTLE_MS)
    return () => clearTimeout(id)
  }, [held, send])

  // Enter = new sequence
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Enter' || ['SELECT', 'BUTTON', 'INPUT'].includes(e.target.tagName)) return
      e.preventDefault()
      nextSequence()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [nextSequence])

  const finished = round.finishedAt != null
  const current = finished ? null : round.seq[round.idx]
  const playing = identifyChord(held, key)
  const hint = useMemo(
    () => new Set(settings.showHints && current ? hintVoicing(current) : []),
    [settings.showHints, current],
  )

  // Keyboard range C3–C6, widened if notes outside it are held.
  const heldList = [...held]
  const low = Math.min(48, ...heldList.map((n) => n - (n % 12)))
  const high = Math.max(84, ...heldList.map((n) => n - (n % 12) + 12))

  const toggleVirtual = (note) => send({ type: 'toggleVirtual', note })

  return (
    <div className="app">
      <header className="topbar">
        <h1>Chord Trainer</h1>
        <MidiStatus midi={midi} inputId={inputId} setInputId={setInputId} />
      </header>

      <section className="controls">
        <div className="field">
          <span className="field-label">Key</span>
          <div className="row">
            <select
              value={settings.tonic}
              onChange={(e) => updateSettings({ tonic: e.target.value })}
              aria-label="Tonic"
            >
              {MODES[settings.mode].tonics.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <Segmented
              value={settings.mode}
              onChange={(mode) => updateSettings({ mode })}
              options={Object.entries(MODES).map(([value, m]) => ({ value, label: m.label }))}
            />
          </div>
        </div>

        <div className="field">
          <span className="field-label">Sequence</span>
          <div className="row">
            <Segmented
              value={settings.source}
              onChange={(source) => updateSettings({ source })}
              options={[
                { value: 'progressions', label: 'Common progressions' },
                { value: 'random', label: 'Random' },
              ]}
            />
            {settings.source === 'random' && (
              <select
                value={settings.length}
                onChange={(e) => updateSettings({ length: Number(e.target.value) })}
                aria-label="Number of chords"
              >
                {[3, 4, 5, 6, 8].map((n) => (
                  <option key={n} value={n}>
                    {n} chords
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        <div className="field">
          <span className="field-label">Options</span>
          <div className="row toggles">
            <Toggle label="Seventh chords" checked={settings.sevenths} onChange={(v) => updateSettings({ sevenths: v })} />
            <Toggle label="Show chord names" checked={settings.showNames} onChange={(v) => updateSettings({ showNames: v })} />
            <Toggle label="Root in bass" checked={settings.rootInBass} onChange={(v) => updateSettings({ rootInBass: v })} />
            <Toggle label="Hints" checked={settings.showHints} onChange={(v) => updateSettings({ showHints: v })} />
          </div>
        </div>
      </section>

      <main className="stage">
        <div className="key-heading">
          <h2>
            {settings.tonic} {MODES[settings.mode].label.toLowerCase()}
          </h2>
          <p className="scale">{key.scale.map((n) => n.name).join(' · ')}</p>
        </div>

        <ol className="sequence">
          {round.seq.map((chord, i) => {
            const state = i < round.idx ? 'done' : i === round.idx && !finished ? 'current' : 'pending'
            return (
              <li key={i} className={`chord-card ${state}`}>
                <span className="numeral">{chord.numeral}</span>
                <span className="chord-name">
                  {settings.showNames || state === 'done' ? chord.name : '?'}
                </span>
              </li>
            )
          })}
        </ol>

        <div className="status" aria-live="polite">
          {finished ? (
            <>
              <p className="status-main success">Done in {formatTime(round.finishedAt - round.startedAt)}</p>
              <button type="button" className="primary" onClick={nextSequence}>
                Next sequence <kbd>Enter</kbd>
              </button>
            </>
          ) : (
            <p className="status-main">
              Play <strong>{current.numeral}</strong>
              {settings.showNames && <> ({current.name})</>}
            </p>
          )}
          <p className="status-sub">
            {held.size === 0
              ? 'Hold all notes of the chord at once. Any voicing works.'
              : `You're playing: ${playing ?? [...held].sort((a, b) => a - b).map(noteLabel).join(' ')}`}
          </p>
        </div>

        <div className="actions">
          <button type="button" onClick={restart}>
            Restart
          </button>
          <button type="button" onClick={nextSequence}>
            New sequence
          </button>
          <span className="stats">
            Completed: {stats.completed}
            {stats.best != null && <> · Best: {formatTime(stats.best)}</>}
          </span>
        </div>
      </main>

      <Keyboard
        low={low}
        high={high}
        held={held}
        hint={hint}
        feedbackPcs={settings.showHints && current ? new Set(current.pcs) : null}
        onToggle={toggleVirtual}
      />
      <p className="footnote">
        No MIDI device? Click the keys to toggle notes on and off.
        {virtualHeld.size > 0 && (
          <>
            {' '}
            <button type="button" className="link" onClick={() => send({ type: 'clearVirtual' })}>
              Release clicked notes
            </button>
          </>
        )}
      </p>
    </div>
  )
}

function MidiStatus({ midi, inputId, setInputId }) {
  const connected = midi.inputs.filter((i) => i.state === 'connected')
  let text
  let tone = 'warn'
  if (midi.status === 'unsupported') text = 'Web MIDI not supported in this browser. Try Chrome or Edge.'
  else if (midi.status === 'pending') text = 'Waiting for MIDI permission…'
  else if (midi.status === 'denied') text = 'MIDI access was blocked'
  else if (connected.length === 0) text = 'No MIDI device connected'
  else {
    text = 'MIDI ready'
    tone = 'ok'
  }
  return (
    <div className="midi">
      <span className={`pill ${tone}`}>{text}</span>
      {connected.length > 0 && (
        <select value={inputId} onChange={(e) => setInputId(e.target.value)} aria-label="MIDI input">
          <option value="all">All inputs</option>
          {connected.map((i) => (
            <option key={i.id} value={i.id}>
              {i.name}
            </option>
          ))}
        </select>
      )}
    </div>
  )
}

function Segmented({ value, onChange, options }) {
  return (
    <div className="segmented" role="radiogroup">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          className={value === o.value ? 'active' : ''}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

function Toggle({ label, checked, onChange }) {
  return (
    <label className="toggle">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  )
}
