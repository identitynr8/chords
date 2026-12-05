import { useEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore } from 'react'
import './App.css'
import { CircleOfFifths } from './CircleOfFifths'
import { KeySignature } from './KeySignature'
import { Keyboard } from './Keyboard'
import { Stats } from './Stats'
import { loadSettings, saveSettings } from './settings'
import { getStats, recordTime, subscribe } from './stats'
import { useMidi } from './useMidi'
import {
  chordKey,
  generateStream,
  identifyChord,
  keyName,
  keySignature,
  makeKey,
  noteLabel,
  startGenerator,
} from './theory'
import { HISTORY, LOOKAHEAD, SETTLE_MS, initialState, reducer } from './trainer'

const freshStream = (settings, stats) =>
  generateStream(settings, startGenerator(settings.tonic, settings.mode), LOOKAHEAD + 1, stats)

export default function App() {
  const [saved] = useState(loadSettings)
  const [inputId, setInputId] = useState(saved.inputId)
  const stats = useSyncExternalStore(subscribe, getStats)
  const [state, dispatch] = useReducer(reducer, null, () =>
    initialState(saved.settings, freshStream(saved.settings, getStats())),
  )
  const { settings, queue, idx, matched, gen, held } = state
  const midi = useMidi(inputId, dispatch)

  // With key rotation the key changes as you play: everything key-related follows the current chord.
  const current = queue[idx]
  const key = useMemo(() => makeKey(current.tonic, current.mode), [current.tonic, current.mode])

  // Remember the settings, with the key being played now, so a refresh carries on in that key.
  useEffect(() => {
    saveSettings({ ...settings, tonic: current.tonic, mode: current.mode }, inputId)
  }, [settings, current.tonic, current.mode, inputId])

  function updateSettings(patch) {
    const next = { ...settings, ...patch }
    const newKey = 'tonic' in patch
    const regenerate = newKey || ['source', 'chordType'].some((k) => k in patch)
    // A new chord stream starts in the chosen key, or else in the key being played now.
    if (regenerate && !newKey) Object.assign(next, { tonic: current.tonic, mode: current.mode })
    dispatch({ type: 'settings', settings: next, stream: regenerate ? freshStream(next, stats) : null })
  }

  // Judge the chord once the held keys stop changing. The action carries the continuation
  // of the chord stream, used if the queue of upcoming chords is running low.
  useEffect(() => {
    if (held.size === 0) return
    const id = setTimeout(
      () => dispatch({ type: 'check', more: generateStream(settings, gen, LOOKAHEAD, getStats()) }),
      SETTLE_MS,
    )
    return () => clearTimeout(id)
  }, [held, settings, gen])

  // Time each chord from when it becomes current until it is played correctly.
  const shownAt = useRef({ id: null, t: 0 })
  const recorded = useRef(null)
  useEffect(() => {
    shownAt.current = { id: current.id, t: performance.now() }
  }, [current.id])
  useEffect(() => {
    if (!matched || recorded.current === current.id || shownAt.current.id !== current.id) return
    recorded.current = current.id
    recordTime(
      chordKey(current.name, current.tonic, current.mode),
      keyName(current.tonic, current.mode),
      performance.now() - shownAt.current.t,
    )
  }, [matched, current])

  const start = Math.max(0, idx - HISTORY)
  const shown = queue.slice(start, idx + LOOKAHEAD + 1)
  const playing = identifyChord(held, key)

  // Keyboard range C2–C7 (five octaves), widened if notes outside it are held.
  const heldList = [...held]
  const low = Math.min(36, ...heldList.map((n) => n - (n % 12)))
  const high = Math.max(96, ...heldList.map((n) => n - (n % 12) + 12))

  return (
    <div className="app">
      <header className="topbar">
        <h1>Chord Trainer</h1>
        <MidiStatus midi={midi} inputId={inputId} setInputId={setInputId} />
      </header>

      <section className="controls">
        <div className="field key-field">
          <CircleOfFifths
            tonic={current.tonic}
            mode={current.mode}
            onChange={(tonic, mode) => updateSettings({ tonic, mode })}
          />
        </div>

        <div className="other-fields">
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
                { value: 'extended', label: 'Extended' },
                { value: 'mixed', label: 'Mixed' },
              ]}
            />
          </div>

          <div className="field">
            <span className="field-label">Change key</span>
            <div className="row">
              <Segmented
                value={settings.rotate}
                onChange={(rotate) => updateSettings({ rotate })}
                options={[
                  { value: 'off', label: 'Off' },
                  { value: 'fifths', label: 'Circle of fifths' },
                  { value: 'random', label: 'Random' },
                ]}
              />
              {settings.rotate !== 'off' && (
                <label className="every">
                  every
                  <select
                    value={settings.rotateEvery}
                    onChange={(e) => updateSettings({ rotateEvery: Number(e.target.value) })}
                  >
                    {[1, 2, 4, 8].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                  {settings.source === 'random' ? 'groups of 4 chords' : 'progressions'}
                </label>
              )}
            </div>
          </div>

          <div className="field">
            <span className="field-label">Options</span>
            <div className="row toggles">
              <Toggle label="Show chord names" checked={settings.showNames} onChange={(v) => updateSettings({ showNames: v })} />
              <Toggle
                label="Highlight scale"
                checked={settings.highlightScale}
                onChange={(v) => updateSettings({ highlightScale: v })}
              />
              <Toggle
                label="Focus on weak spots"
                checked={settings.focusWeak}
                onChange={(v) => updateSettings({ focusWeak: v })}
              />
            </div>
          </div>
        </div>
      </section>

      <main className="stage">
        <div className="stage-top">
          <div className="key-heading">
            <h2>
              {current.tonic} {current.mode}
            </h2>
            <KeySignature signature={keySignature(key)} />
            <p className="scale">{key.scale.map((n) => n.name).join(' · ')}</p>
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
                    {chord.newKey && (
                      <span className="card-key">
                        {chord.tonic} {chord.mode}
                      </span>
                    )}
                    <span className={`numeral${chord.numeral.length > 6 ? ' long' : ''}`}>{chord.numeral}</span>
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
          <p className="progression">
            {current.progression && (
              <>
                {current.progression.name && <span className="progression-name">{current.progression.name}</span>}
                {current.progression.numerals.map((numeral, i) => (
                  <span key={i} className={i === current.progression.step ? 'step now' : 'step'}>
                    {numeral}
                  </span>
                ))}
              </>
            )}
          </p>
          <p className="status-sub">
            {held.size > 0 &&
              `You're playing: ${playing ?? [...held].sort((a, b) => a - b).map(noteLabel).join(' ')}`}
          </p>
        </div>
      </main>

      <Keyboard
        low={low}
        high={high}
        held={held}
        chordPcs={current.pcs}
        scalePcs={settings.highlightScale ? key.scale.map((n) => n.pc) : null}
      />

      <Stats stats={stats} currentKey={keyName(current.tonic, current.mode)} />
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
        <select
          value={connected.some((i) => i.id === inputId) ? inputId : 'all'}
          onChange={(e) => setInputId(e.target.value)}
          aria-label="MIDI input"
        >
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
