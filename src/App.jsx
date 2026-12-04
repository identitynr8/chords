import { useEffect, useMemo, useReducer, useState } from 'react'
import './App.css'
import { KeySignature } from './KeySignature'
import { Keyboard } from './Keyboard'
import { useMidi } from './useMidi'
import { MODES, generateStream, hintVoicing, identifyChord, keySignature, makeKey, noteLabel, tonicPc } from './theory'
import { DEFAULT_SETTINGS, HISTORY, LOOKAHEAD, SETTLE_MS, initialState, reducer } from './trainer'

const freshStream = (settings) =>
  generateStream(makeKey(settings.tonic, settings.mode), settings, null, LOOKAHEAD + 1)

export default function App() {
  const [inputId, setInputId] = useState('all')
  const [state, dispatch] = useReducer(reducer, null, () => initialState(freshStream(DEFAULT_SETTINGS)))
  const { settings, queue, idx, matched, lastChunk, held } = state
  const midi = useMidi(inputId, dispatch)
  const key = useMemo(() => makeKey(settings.tonic, settings.mode), [settings.tonic, settings.mode])

  function updateSettings(patch) {
    const next = { ...settings, ...patch }
    if (patch.mode && patch.mode !== settings.mode) {
      // Keep the same tonic pitch, respelled for the new mode (e.g. D♭ major -> C♯ minor).
      const pc = tonicPc(settings.tonic)
      next.tonic = MODES[patch.mode].tonics.find((t) => tonicPc(t) === pc)
    }
    const regenerate = ['tonic', 'mode', 'source', 'chordType'].some((k) => k in patch)
    dispatch({ type: 'settings', settings: next, stream: regenerate ? freshStream(next) : null })
  }

  // Judge the chord once the held keys stop changing. The action carries the continuation
  // of the chord stream, used if the queue of upcoming chords is running low.
  useEffect(() => {
    if (held.size === 0) return
    const id = setTimeout(
      () => dispatch({ type: 'check', more: generateStream(key, settings, lastChunk, LOOKAHEAD) }),
      SETTLE_MS,
    )
    return () => clearTimeout(id)
  }, [held, key, settings, lastChunk])

  const current = queue[idx]
  const start = Math.max(0, idx - HISTORY)
  const shown = queue.slice(start, idx + LOOKAHEAD + 1)
  const playing = identifyChord(held, key)
  const hint = useMemo(
    () => new Set(settings.showHints ? hintVoicing(current) : []),
    [settings.showHints, current],
  )

  // Keyboard range C3–C6, widened if notes outside it are held.
  const heldList = [...held]
  const low = Math.min(48, ...heldList.map((n) => n - (n % 12)))
  const high = Math.max(84, ...heldList.map((n) => n - (n % 12) + 12))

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
          </div>
        </div>

        <div className="field">
          <span className="field-label">Chords</span>
          <Segmented
            value={settings.chordType}
            onChange={(chordType) => updateSettings({ chordType })}
            options={[
              { value: 'triads', label: 'Triads' },
              { value: 'sevenths', label: 'Sevenths' },
              { value: 'mixed', label: 'Mixed' },
            ]}
          />
        </div>

        <div className="field">
          <span className="field-label">Options</span>
          <div className="row toggles">
            <Toggle label="Show chord names" checked={settings.showNames} onChange={(v) => updateSettings({ showNames: v })} />
            <Toggle label="Hints" checked={settings.showHints} onChange={(v) => updateSettings({ showHints: v })} />
          </div>
        </div>
      </section>

      <main className="stage">
        <div className="stage-top">
          <div className="key-heading">
            <h2>
              {settings.tonic} {MODES[settings.mode].label.toLowerCase()}
            </h2>
            <p className="scale">{key.scale.map((n) => n.name).join(' · ')}</p>
            <KeySignature signature={keySignature(key)} />
          </div>

          <div className="cards">
            <svg className="arrow" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 3v15m-6-6 6 6 6-6" />
            </svg>
            {/* Cards are placed by their offset from the current chord (-1, 0, 1 visible), so when
                the current chord changes they all slide one slot left under the fixed arrow. */}
            <ol className="sequence">
              {shown.map((chord, i) => {
                const offset = start + i - idx
                const state =
                  offset === 0 ? (matched ? 'current matched' : 'current') : offset < 0 ? 'done' : 'pending'
                const hidden = Math.abs(offset) > 1
                return (
                  <li
                    key={chord.id}
                    className={`chord-card ${state}${hidden ? ' offstage' : ''}`}
                    style={{ '--offset': offset }}
                    aria-hidden={hidden || undefined}
                    aria-current={offset === 0 ? 'step' : undefined}
                  >
                    <span className="numeral">{chord.numeral}</span>
                    <span className="chord-name">
                      {settings.showNames || state === 'done' || state === 'current matched' ? chord.name : '?'}
                    </span>
                  </li>
                )
              })}
            </ol>
          </div>

          <p className="instructions">Hold all notes of the chord at once. Any voicing works.</p>
        </div>

        <div className="status" aria-live="polite">
          <p className="status-sub">
            {held.size > 0 &&
              `You're playing: ${playing ?? [...held].sort((a, b) => a - b).map(noteLabel).join(' ')}`}
          </p>
        </div>
      </main>

      <Keyboard
        hint={hint}
        feedbackPcs={settings.showHints ? new Set(current.pcs) : null}
        low={low}
        high={high}
        held={held}
      />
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
  else if (connected.length === 0) text = 'No MIDI device connected. Connect one to play.'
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
