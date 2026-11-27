import { useRef, useState } from 'react'

/** Barras por día con línea de objetivo y tooltip al tocar */
export function BarChart({ data, goal, unit = '', height = 180 }: { data: { label: string; tip: string; y: number }[]; goal?: number; unit?: string; height?: number }) {
  const ref = useRef<SVGSVGElement>(null)
  const [hover, setHover] = useState<number | null>(null)
  const W = 340, H = height, L = 40, R = 8, T = 12, B = 22
  if (!data.length) return null
  const max = Math.max(goal ?? 0, ...data.map((d) => d.y)) * 1.1 || 1
  const bw = (W - L - R) / data.length
  const sy = (y: number) => T + (1 - y / max) * (H - T - B)
  const ticks = [0, max / 3, (2 * max) / 3].filter((t) => !goal || Math.abs(sy(t) - sy(goal)) > 12)
  const every = Math.ceil(data.length / 7)

  function onMove(e: React.PointerEvent) {
    const r = ref.current!.getBoundingClientRect()
    const px = ((e.clientX - r.left) / r.width) * W
    setHover(Math.max(0, Math.min(data.length - 1, Math.floor((px - L) / bw))))
  }
  const h = hover != null ? data[hover] : null

  return (
    <div className="relative select-none" style={{ touchAction: 'pan-y' }}>
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHover(null)}>
        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={L} x2={W - R} y1={sy(t)} y2={sy(t)} stroke="#27272a" />
            <text x={L - 6} y={sy(t) + 4} textAnchor="end" fontSize="10" fill="#9c9c9c">{Math.round(t).toLocaleString('es-ES')}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = L + i * bw + Math.min(2, bw * 0.15)
          const w = Math.max(1, bw - Math.min(4, bw * 0.3))
          const y = sy(d.y)
          return (
            <g key={i}>
              {d.y > 0 && <path d={`M${x},${H - B}V${y + Math.min(4, (H - B - y) / 2)}q0,-4 4,-4h${w - 8}q4,0 4,4V${H - B}z`} fill={hover === i ? '#fdba74' : '#fb923c'} opacity={hover == null || hover === i ? 1 : 0.6} />}
              {i % every === 0 && <text x={x + w / 2} y={H - 6} textAnchor="middle" fontSize="10" fill="#9c9c9c">{d.label}</text>}
            </g>
          )
        })}
        {goal != null && goal > 0 && (
          <g>
            <line x1={L} x2={W - R} y1={sy(goal)} y2={sy(goal)} stroke="#e4e4e7" strokeDasharray="4 4" strokeWidth="1.5" />
            <text x={L - 6} y={sy(goal) + 4} textAnchor="end" fontSize="10" fontWeight="600" fill="#e4e4e7">{Math.round(goal).toLocaleString('es-ES')}</text>
          </g>
        )}
      </svg>
      {h && hover != null && (
        <div className="absolute top-0 pointer-events-none rounded-lg bg-zinc-800 border border-zinc-700 px-2 py-1 text-xs shadow"
          style={{ left: `${((L + hover * bw + bw / 2) / W) * 100}%`, transform: `translateX(${hover > data.length / 2 ? '-105%' : '5%'})` }}>
          <div className="font-semibold text-zinc-100">{Math.round(h.y).toLocaleString('es-ES')} {unit}</div>
          <div className="text-zinc-400">{h.tip}</div>
        </div>
      )}
    </div>
  )
}
