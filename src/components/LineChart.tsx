import { useRef, useState } from 'react'

export interface Point { x: number; y: number; label?: string }

/** Gráfica de línea de una sola serie, con cruz + tooltip al tocar */
export function LineChart({ data, unit = '', height = 200, fmtX }: { data: Point[]; unit?: string; height?: number; fmtX: (x: number) => string }) {
  const ref = useRef<SVGSVGElement>(null)
  const [hover, setHover] = useState<number | null>(null)
  const W = 340, H = height, L = 40, R = 12, T = 14, B = 26
  if (data.length === 0) return null

  const xs = data.map((d) => d.x), ys = data.map((d) => d.y)
  let x0 = Math.min(...xs), x1 = Math.max(...xs)
  if (x0 === x1) { x0 -= 86400000; x1 += 86400000 }
  let y0 = Math.min(...ys), y1 = Math.max(...ys)
  const pad = (y1 - y0) * 0.15 || Math.max(1, y1 * 0.05)
  y0 = Math.max(0, y0 - pad); y1 = y1 + pad
  const sx = (x: number) => L + ((x - x0) / (x1 - x0)) * (W - L - R)
  const sy = (y: number) => T + (1 - (y - y0) / (y1 - y0)) * (H - T - B)

  const ticks = Array.from({ length: 4 }, (_, i) => y0 + ((y1 - y0) * i) / 3)
  const path = data.map((d, i) => `${i ? 'L' : 'M'}${sx(d.x).toFixed(1)},${sy(d.y).toFixed(1)}`).join('')

  function onMove(e: React.PointerEvent) {
    const r = ref.current!.getBoundingClientRect()
    const px = ((e.clientX - r.left) / r.width) * W
    let best = 0
    data.forEach((d, i) => { if (Math.abs(sx(d.x) - px) < Math.abs(sx(data[best].x) - px)) best = i })
    setHover(best)
  }

  const h = hover != null ? data[hover] : null
  const fmtY = (v: number) => v.toLocaleString('es-ES', { maximumFractionDigits: 1 })

  return (
    <div className="relative select-none" style={{ touchAction: 'pan-y' }}>
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} className="w-full h-auto"
        onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHover(null)}>
        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={L} x2={W - R} y1={sy(t)} y2={sy(t)} stroke="#27272a" strokeWidth="1" />
            <text x={L - 6} y={sy(t) + 4} textAnchor="end" fontSize="10" fill="#9c9c9c">{fmtY(t)}</text>
          </g>
        ))}
        <text x={L} y={H - 6} fontSize="10" fill="#9c9c9c">{fmtX(x0)}</text>
        <text x={W - R} y={H - 6} fontSize="10" fill="#9c9c9c" textAnchor="end">{fmtX(x1)}</text>
        <path d={path} fill="none" stroke="#338ced" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {data.length <= 30 && data.map((d, i) => (
          <circle key={i} cx={sx(d.x)} cy={sy(d.y)} r="4" fill="#338ced" stroke="#18181b" strokeWidth="2" />
        ))}
        {h && (
          <>
            <line x1={sx(h.x)} x2={sx(h.x)} y1={T} y2={H - B} stroke="#71717a" strokeWidth="1" />
            <circle cx={sx(h.x)} cy={sy(h.y)} r="5" fill="#338ced" stroke="#18181b" strokeWidth="2" />
          </>
        )}
      </svg>
      {h && (
        <div className="absolute top-0 pointer-events-none rounded-lg bg-zinc-800 border border-zinc-700 px-2 py-1 text-xs shadow"
          style={{ left: `${(sx(h.x) / W) * 100}%`, transform: `translateX(${sx(h.x) > W / 2 ? '-105%' : '5%'})` }}>
          <div className="font-semibold text-zinc-100">{fmtY(h.y)} {unit}</div>
          <div className="text-zinc-400">{h.label ?? fmtX(h.x)}</div>
        </div>
      )}
    </div>
  )
}
