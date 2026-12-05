import { noteLabel } from './theory'

const BLACK = new Set([1, 3, 6, 8, 10])
const isBlack = (n) => BLACK.has(n % 12)

/**
 * Display-only keyboard showing the keys held on the MIDI device: green if the note is in the chord, red if not.
 * With `scalePcs`, keys in the scale are tinted.
 */
export function Keyboard({ low, high, held, chordPcs, scalePcs }) {
  const notes = []
  for (let n = low; n <= high; n++) notes.push(n)
  const whites = notes.filter((n) => !isBlack(n))
  const w = 100 / whites.length

  const classFor = (n) => {
    const cls = ['key', isBlack(n) ? 'black' : 'white']
    if (held.has(n)) cls.push('held', chordPcs.includes(n % 12) ? 'good' : 'bad')
    else if (scalePcs?.includes(n % 12)) cls.push('in-scale')
    return cls.join(' ')
  }

  let whiteIndex = -1
  const blackKeys = []
  for (const n of notes) {
    if (!isBlack(n)) {
      whiteIndex++
      continue
    }
    blackKeys.push(
      <div
        key={n}
        className={classFor(n)}
        style={{ left: `${(whiteIndex + 1) * w - w * 0.3}%`, width: `${w * 0.6}%` }}
      />,
    )
  }

  return (
    <div className="keyboard" aria-hidden="true">
      {whites.map((n) => (
        <div key={n} className={classFor(n)} style={{ width: `${w}%` }}>
          {n % 12 === 0 && <span className="key-label">{noteLabel(n)}</span>}
        </div>
      ))}
      {blackKeys}
    </div>
  )
}
