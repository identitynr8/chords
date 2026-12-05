import { useState } from 'react'
import { resetStats } from './stats'
import { CIRCLE_OF_FIFTHS, keyName } from './theory'

const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`

// Every key in a fixed order (major keys round the circle of fifths, then minor keys), so the
// tabs don't move around as times change.
const ALL_KEYS = ['major', 'minor'].flatMap((mode) =>
  CIRCLE_OF_FIFTHS.map((k) => keyName(mode === 'major' ? k.major : k.minor, mode)),
)

// Chord ids look like "G in C major"; returns the chords of one key, slowest first.
function chordsIn(stats, key) {
  const suffix = ` in ${key}`
  return Object.entries(stats.chords)
    .filter(([id]) => id.endsWith(suffix))
    .map(([id, { n, avg }]) => ({ name: id.slice(0, -suffix.length), n, avg }))
    .sort((a, b) => b.avg - a.avg)
}

/**
 * Practice times with one tab per key practised: the key's average, and its chords slowest first.
 * Shows the key being played unless another tab has been picked.
 */
export function Stats({ stats, currentKey }) {
  const [picked, setPicked] = useState(null)
  const keys = ALL_KEYS.filter((k) => stats.keys[k])
  const shown = [picked, currentKey].find((k) => k && stats.keys[k]) ?? keys[0]
  const chords = shown ? chordsIn(stats, shown) : []

  return (
    <section className="stats" aria-label="Practice stats">
      <header className="stats-header">
        <h2>Your times</h2>
        {keys.length > 0 && (
          <button type="button" className="link-button" onClick={resetStats}>
            Reset
          </button>
        )}
      </header>
      {keys.length === 0 ? (
        <p className="stats-empty">
          Play some chords to see which ones take you longest. Times are saved in this browser.
        </p>
      ) : (
        <>
          <div className="stats-tabs" role="tablist" aria-label="Key">
            {keys.map((k) => (
              <button
                key={k}
                type="button"
                role="tab"
                id={`stats-tab-${k}`}
                aria-selected={k === shown}
                className={k === shown ? 'active' : ''}
                onClick={() => setPicked(k)}
              >
                {k}
                <span className="stats-tab-time">{seconds(stats.keys[k].avg)}</span>
              </button>
            ))}
          </div>
          <div className="stats-panel" role="tabpanel" aria-labelledby={`stats-tab-${shown}`}>
            <h3>Slowest chords in {shown}</h3>
            <ol>
              {chords.map((r) => (
                <li key={r.name}>
                  <span className="stats-name">{r.name}</span>
                  <span className="stats-time">{seconds(r.avg)}</span>
                  <span className="stats-count">×{r.n}</span>
                </li>
              ))}
            </ol>
          </div>
        </>
      )}
    </section>
  )
}
