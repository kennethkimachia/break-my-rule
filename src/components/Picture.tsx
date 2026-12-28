import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { show, type Picture as PictureData } from '../../shared/topics'

const STRIPES = 'repeating-linear-gradient(45deg, transparent 0 5px, rgb(20 49 44 / 0.35) 5px 7px)'

export function Picture({ picture }: { picture: PictureData }) {
  return (
    <figure>
      <figcaption className="font-bold">{picture.caption}</figcaption>
      {picture.kind === 'bar' && <Bar picture={picture} />}
      {picture.kind === 'faces' && <Faces picture={picture} />}
      {picture.kind === 'line' && <Line picture={picture} />}
    </figure>
  )
}

function Bar({ picture }: { picture: Extract<PictureData, { kind: 'bar' }> }) {
  const style = (i: number) =>
    i === 0 ? { backgroundColor: 'var(--color-ruler)' } : { backgroundColor: '#fff', backgroundImage: STRIPES }
  return (
    <>
      <div className="mt-2 flex h-10 overflow-hidden rounded border-2 border-ink" aria-hidden="true">
        {picture.parts.map((part, i) => (
          <div
            key={part.label}
            className={i > 0 ? 'border-l-2 border-ink' : ''}
            style={{ ...style(i), flex: `${part.size} 0 0` }}
          />
        ))}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-base">
        {picture.parts.map((part, i) => (
          <li key={part.label} className="flex items-center gap-2">
            <span className="size-4 shrink-0 border border-ink" style={style(i)} aria-hidden="true" />
            {part.label}
          </li>
        ))}
      </ul>
    </>
  )
}

function Faces({ picture }: { picture: Extract<PictureData, { kind: 'faces' }> }) {
  const all = Array.from({ length: picture.count }, (_, i) => i + 1)
  // Bigger dice need narrow columns to fit on a phone.
  const pad = picture.count > 6 ? 'px-0.5 py-1.5 text-base' : 'p-1.5'
  const rows = [
    { label: picture.aLabel, faces: picture.a },
    { label: picture.bLabel, faces: picture.b },
  ]
  return (
    <Table className="mt-2 border-collapse text-center">
      <TableHeader>
        <TableRow>
          <TableHead
            scope="col"
            className="border border-line bg-card h-auto p-1.5 text-left font-normal whitespace-normal"
          >
            Face
          </TableHead>
          {all.map((f) => (
            <TableHead
              key={f}
              scope="col"
              className={`h-auto border border-line ${pad} text-center ${picture.a.includes(f) && picture.b.includes(f) ? 'bg-ruler' : 'bg-card'}`}
            >
              {f}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.label}>
            <TableHead
              scope="row"
              className="border border-line bg-card h-auto p-1.5 text-left font-normal whitespace-normal"
            >
              {row.label}
            </TableHead>
            {all.map((f) => (
              <TableCell
                key={f}
                className={`border border-line ${pad} font-bold ${picture.a.includes(f) && picture.b.includes(f) ? 'bg-ruler' : 'bg-card'}`}
              >
                {row.faces.includes(f) ? <span aria-label="yes">✓</span> : <span className="sr-only">no</span>}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

function Line({ picture }: { picture: Extract<PictureData, { kind: 'line' }> }) {
  const { slope, intercept, from, to } = picture
  const y = (x: number) => slope * x + intercept
  const low = Math.min(0, y(from))
  const high = Math.max(0, y(to))
  // Room for the labels above and below the line.
  const pad = 22
  const width = 320
  const unit = (width - 60) / (to - from)
  const tall = Math.min(unit, 190 / (high - low))
  const px = (x: number) => 30 + (x - from) * unit
  const py = (v: number) => pad + (high - v) * tall
  const height = (high - low) * tall + 2 * pad
  const cross = -intercept / slope
  const inside = cross > from && cross < to
  const triangle = (a: number, b: number) =>
    `${px(a)},${py(0)} ${px(b)},${py(0)} ${px(a === cross ? b : a)},${py(y(a === cross ? b : a))}`
  const below = inside ? ((cross - from) * Math.abs(y(from))) / 2 : 0
  const above = ((to - Math.max(from, cross)) * y(to)) / 2
  const description = inside
    ? `The line is below the axis up to ${show(cross)}, making an area of ${show(below)}, then above it, making an area of ${show(above)}.`
    : `The line stays above the axis, making an area of ${show(above)}.`
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="mt-2 w-full max-w-md" role="img" aria-label={description}>
      <defs>
        <pattern id="below" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="7" height="7" fill="#fff" />
          <rect width="2" height="7" fill="#b02a18" />
        </pattern>
      </defs>
      {inside && <polygon points={triangle(from, cross)} fill="url(#below)" stroke="#b02a18" />}
      <polygon points={triangle(Math.max(from, cross), to)} fill="#ffc83d" stroke="#14312c" />
      <line x1="10" x2={width - 10} y1={py(0)} y2={py(0)} stroke="#14312c" strokeWidth="1.5" />
      <line x1={px(from)} y1={py(y(from))} x2={px(to)} y2={py(y(to))} stroke="#14312c" strokeWidth="3" />
      {Array.from({ length: to - from + 1 }, (_, i) => from + i).map((x) => (
        <text
          key={x}
          x={px(x)}
          y={py(0) + 15}
          fontSize="12"
          textAnchor="middle"
          fill="#14312c"
          stroke="#fff"
          strokeWidth="4"
          paintOrder="stroke"
        >
          {x}
        </text>
      ))}
      {inside && (
        <text x={px(from) + 5} y={py(y(from)) + 14} fontSize="13" fontWeight="700" fill="#b02a18">
          below: {show(below)}
        </text>
      )}
      <text x={px(to) - 6} y={py(y(to)) - 4} fontSize="13" fontWeight="700" textAnchor="end" fill="#14312c">
        above: {show(above)}
      </text>
    </svg>
  )
}
