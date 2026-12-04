// Treble-clef staff showing a key signature.

// Staff positions in steps (lines and spaces) above the bottom line E4.
const SHARP_STEPS = [8, 5, 9, 6, 3, 7, 4] // F5 C5 G5 D5 A4 E5 B4
const FLAT_STEPS = [4, 7, 3, 6, 2, 5, 1] // B4 E5 A4 D5 G4 C5 F4

const SPACE = 10 // distance between staff lines
const TOP = 16 // room above the staff for flat stems / high sharps
const STAFF_H = SPACE * 4
const CLEF_W = 34
const ACC_W = 10

const stepY = (step) => TOP + STAFF_H - (step * SPACE) / 2

function Sharp({ x, y }) {
  return (
    <g>
      <line x1={x - 1.6} y1={y - 8} x2={x - 1.6} y2={y + 9} strokeWidth="1" />
      <line x1={x + 1.6} y1={y - 9} x2={x + 1.6} y2={y + 8} strokeWidth="1" />
      <line x1={x - 4} y1={y - 1.8} x2={x + 4} y2={y - 4.2} strokeWidth="2" />
      <line x1={x - 4} y1={y + 4.2} x2={x + 4} y2={y + 1.8} strokeWidth="2" />
    </g>
  )
}

function Flat({ x, y }) {
  return (
    <g>
      <line x1={x - 2.5} y1={y - 13} x2={x - 2.5} y2={y + 3.5} strokeWidth="1" />
      <path
        d={`M ${x - 2.5} ${y + 3.5} C ${x + 6} ${y - 1}, ${x + 5.5} ${y - 7}, ${x - 2.5} ${y - 2.5}`}
        fill="none"
        strokeWidth="1.8"
      />
    </g>
  )
}

export function KeySignature({ signature }) {
  const { type, count, notes } = signature
  const width = CLEF_W + count * ACC_W + 12
  const height = TOP * 2 + STAFF_H
  const steps = type === 'sharp' ? SHARP_STEPS : FLAT_STEPS
  const Accidental = type === 'sharp' ? Sharp : Flat
  const caption =
    count === 0 ? 'No sharps or flats' : `${count} ${type}${count > 1 ? 's' : ''}: ${notes.join(' ')}`

  return (
    <figure className="key-signature">
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        stroke="currentColor"
        fill="currentColor"
        role="img"
        aria-label={`Key signature: ${caption}`}
      >
        {[0, 2, 4, 6, 8].map((step) => (
          <line key={step} x1="0" x2={width} y1={stepY(step)} y2={stepY(step)} strokeWidth="1" />
        ))}
        <text className="clef" x="3" y={stepY(2)} fontSize={SPACE * 4} stroke="none">
          𝄞
        </text>
        {steps.slice(0, count).map((step, i) => (
          <Accidental key={i} x={CLEF_W + i * ACC_W + 4} y={stepY(step)} />
        ))}
      </svg>
      <figcaption>{caption}</figcaption>
    </figure>
  )
}
