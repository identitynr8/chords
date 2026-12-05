import { useState } from 'react'
import { dailyTimes, resetStats } from './stats'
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

const SHOWN_DAYS = 30
const dateLabel = (day) =>
  new Date(`${day}T12:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })
const shortDate = (day) => new Date(`${day}T12:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

/**
 * Column chart of the average time per day in one key (the last SHOWN_DAYS practice days), so you
 * can see a key getting faster. Hover a column for its numbers; a table carries the same
 * data for screen readers.
 */
function ProgressChart({ days }) {
  const [hover, setHover] = useState(null)
  if (days.length < 2) {
    return <p className="stats-empty">Practise this key on another day to see your progress here.</p>
  }
  const shown = days.slice(-SHOWN_DAYS)
  const top = Math.max(1, Math.ceil(Math.max(...shown.map((d) => d.avg)) / 1000)) // whole seconds
  const ticks = [top, top / 2, 0]
  const last = shown.at(-1)
  return (
    <figure className="progress">
      <figcaption>Average time per day</figcaption>
      <div className="progress-plot" aria-hidden="true">
        {ticks.map((t) => (
          <div key={t} className="progress-grid" style={{ bottom: `${(t / top) * 100}%` }}>
            <span>{t % 1 ? t.toFixed(1) : t} s</span>
          </div>
        ))}
        <div className="progress-columns">
          {shown.map((d, i) => (
            <div
              key={d.day}
              className="progress-column"
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
            >
              <div className="progress-bar" style={{ height: `${(d.avg / 1000 / top) * 100}%` }}>
                {i === shown.length - 1 && <span className="progress-value">{seconds(last.avg)}</span>}
              </div>
              {hover === i && (
                <div className={`progress-tip${i > shown.length / 2 ? ' left' : ''}`}>
                  <strong>{dateLabel(d.day)}</strong>
                  <span>
                    {seconds(d.avg)} · {d.n} chord{d.n === 1 ? '' : 's'}
                  </span>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="progress-dates" aria-hidden="true">
        <span>{shortDate(shown[0].day)}</span>
        <span>{shortDate(last.day)}</span>
      </div>
      <table className="visually-hidden">
        <caption>Average time per day</caption>
        <thead>
          <tr>
            <th>Day</th>
            <th>Average</th>
            <th>Chords</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((d) => (
            <tr key={d.day}>
              <td>{dateLabel(d.day)}</td>
              <td>{seconds(d.avg)}</td>
              <td>{d.n}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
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
            <ProgressChart days={dailyTimes(stats, shown)} />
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
