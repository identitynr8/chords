// Key picker laid out as the circle of fifths: major keys on the outer ring, relative minors inside.
import { CIRCLE_OF_FIFTHS } from './theory'

const SIZE = 232
const C = SIZE / 2
const R_OUTER = 114
const R_MID = 80 // boundary between the major and minor rings
const R_INNER = 50

const polar = (r, deg) => {
  const a = ((deg - 90) * Math.PI) / 180
  return [C + r * Math.cos(a), C + r * Math.sin(a)]
}

// Annular sector between radii r0 < r1, centred on angle `mid`, 30° wide.
function sector(r0, r1, mid) {
  const [a0, a1] = [mid - 15, mid + 15]
  const [x0, y0] = polar(r1, a0)
  const [x1, y1] = polar(r1, a1)
  const [x2, y2] = polar(r0, a1)
  const [x3, y3] = polar(r0, a0)
  return `M ${x0} ${y0} A ${r1} ${r1} 0 0 1 ${x1} ${y1} L ${x2} ${y2} A ${r0} ${r0} 0 0 0 ${x3} ${y3} Z`
}

function Segment({ label, ariaLabel, selected, onSelect, path, textAt, small }) {
  const onKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onSelect()
    }
  }
  return (
    <g
      className={`cof-segment${selected ? ' selected' : ''}${small ? ' minor' : ''}`}
      role="radio"
      aria-checked={selected}
      aria-label={ariaLabel}
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={onKeyDown}
    >
      <path d={path} />
      <text x={textAt[0]} y={textAt[1]} textAnchor="middle" dominantBaseline="central">
        {label}
      </text>
    </g>
  )
}

export function CircleOfFifths({ tonic, mode, onChange }) {
  return (
    <svg
      className="circle-of-fifths"
      width={SIZE}
      height={SIZE}
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      role="radiogroup"
      aria-label="Key"
    >
      {CIRCLE_OF_FIFTHS.map(({ major, minor }, i) => {
        const mid = i * 30
        return (
          <g key={major}>
            <Segment
              label={major}
              ariaLabel={`${major} major`}
              selected={mode === 'major' && tonic === major}
              onSelect={() => onChange(major, 'major')}
              path={sector(R_MID, R_OUTER, mid)}
              textAt={polar((R_MID + R_OUTER) / 2, mid)}
            />
            <Segment
              label={`${minor}m`}
              ariaLabel={`${minor} minor`}
              selected={mode === 'minor' && tonic === minor}
              onSelect={() => onChange(minor, 'minor')}
              path={sector(R_INNER, R_MID, mid)}
              textAt={polar((R_INNER + R_MID) / 2, mid)}
              small
            />
          </g>
        )
      })}
      <text className="cof-center" x={C} y={C - 7} textAnchor="middle" dominantBaseline="central">
        {tonic}
      </text>
      <text className="cof-center-mode" x={C} y={C + 13} textAnchor="middle" dominantBaseline="central">
        {mode}
      </text>
    </svg>
  )
}
