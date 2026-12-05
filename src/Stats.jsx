import { resetStats } from './stats'

const SHOWN = 10
const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`

// Rows sorted slowest first.
const slowest = (table) =>
  Object.entries(table)
    .map(([name, { n, avg }]) => ({ name, n, avg }))
    .sort((a, b) => b.avg - a.avg)

// Chord ids look like "G in C major": show the key in a quieter colour.
function StatsName({ id }) {
  const [chord, key] = id.split(' in ')
  return (
    <span className="stats-name">
      {chord}
      {key && <span className="stats-key"> in {key}</span>}
    </span>
  )
}

function Table({ title, rows }) {
  return (
    <div className="stats-table">
      <h3>{title}</h3>
      <ol>
        {rows.slice(0, SHOWN).map((r) => (
          <li key={r.name}>
            <StatsName id={r.name} />
            <span className="stats-time">{seconds(r.avg)}</span>
            <span className="stats-count">×{r.n}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}

/** Average time per chord and per key (recent attempts), slowest first. */
export function Stats({ stats }) {
  const chords = slowest(stats.chords)
  const keys = slowest(stats.keys)
  return (
    <section className="stats" aria-label="Practice stats">
      <header className="stats-header">
        <h2>Your times</h2>
        {chords.length > 0 && (
          <button type="button" className="link-button" onClick={resetStats}>
            Reset
          </button>
        )}
      </header>
      {chords.length === 0 ? (
        <p className="stats-empty">
          Play some chords to see which ones take you longest. Times are saved in this browser.
        </p>
      ) : (
        <div className="stats-tables">
          <Table title="Slowest chords" rows={chords} />
          <Table title="Slowest keys" rows={keys} />
        </div>
      )}
    </section>
  )
}
