import { noteLabel } from './theory'

const BLACK = new Set([1, 3, 6, 8, 10])
const isBlack = (n) => BLACK.has(n % 12)

export function Keyboard({ low, high, held, hint, feedbackPcs, onToggle }) {
  const notes = []
  for (let n = low; n <= high; n++) notes.push(n)
  const whites = notes.filter((n) => !isBlack(n))
  const w = 100 / whites.length

  const classFor = (n) => {
    const cls = ['key', isBlack(n) ? 'black' : 'white']
    if (held.has(n)) {
      cls.push('held')
      if (feedbackPcs) cls.push(feedbackPcs.has(n % 12) ? 'good' : 'bad')
    } else if (hint.has(n)) {
      cls.push('hint')
    }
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
      <button
        key={n}
        type="button"
        className={classFor(n)}
        style={{ left: `${(whiteIndex + 1) * w - w * 0.3}%`, width: `${w * 0.6}%` }}
        onPointerDown={() => onToggle(n)}
        aria-label={noteLabel(n)}
        aria-pressed={held.has(n)}
      />,
    )
  }

  return (
    <div className="keyboard">
      {whites.map((n) => (
        <button
          key={n}
          type="button"
          className={classFor(n)}
          style={{ width: `${w}%` }}
          onPointerDown={() => onToggle(n)}
          aria-label={noteLabel(n)}
          aria-pressed={held.has(n)}
        >
          {n % 12 === 0 && <span className="key-label">{noteLabel(n)}</span>}
        </button>
      ))}
      {blackKeys}
    </div>
  )
}
