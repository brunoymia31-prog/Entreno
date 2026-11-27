import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'

export function Header({ title, back, right }: { title: ReactNode; back?: boolean; right?: ReactNode }) {
  const nav = useNavigate()
  return (
    <header className="sticky top-0 z-20 bg-zinc-950/90 backdrop-blur pt-safe border-b border-zinc-900">
      <div className="flex items-center gap-2 h-14 px-4">
        {back && (
          <button onClick={() => nav(-1)} className="-ml-2 p-2 text-zinc-400" aria-label="Volver">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M15 18l-6-6 6-6" /></svg>
          </button>
        )}
        <h1 className="text-lg font-semibold truncate flex-1">{title}</h1>
        {right}
      </div>
    </header>
  )
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger' | 'soft' }
export function Button({ variant = 'primary', className = '', ...p }: BtnProps) {
  const v = {
    primary: 'bg-orange-400 text-zinc-950 active:bg-orange-300',
    soft: 'bg-zinc-800 text-zinc-100 active:bg-zinc-700',
    ghost: 'text-zinc-300 active:bg-zinc-800',
    danger: 'bg-red-500/15 text-red-400 active:bg-red-500/25',
  }[variant]
  return <button {...p} className={`rounded-xl px-4 py-3 font-semibold disabled:opacity-40 transition-colors ${v} ${className}`} />
}

export function Card({ children, className = '', onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  return (
    <div onClick={onClick} className={`rounded-2xl bg-zinc-900 border border-zinc-800/60 p-4 ${onClick ? 'active:bg-zinc-800 cursor-pointer' : ''} ${className}`}>
      {children}
    </div>
  )
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative bg-zinc-900 rounded-t-3xl max-h-[88vh] flex flex-col pb-safe">
        <div className="flex items-center justify-between px-4 pt-4 pb-2">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button onClick={onClose} className="p-2 text-zinc-400" aria-label="Cerrar">✕</button>
        </div>
        <div className="overflow-y-auto px-4 pb-4">{children}</div>
      </div>
    </div>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="text-center text-zinc-500 py-10 px-6">{children}</p>
}

export const inputCls = 'w-full rounded-xl bg-zinc-800 border border-zinc-700/50 px-3 py-3 outline-none focus:border-orange-400/70'

export function Segmented<T extends string | number>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: readonly (readonly [T, string])[] }) {
  return (
    <div className="grid gap-1 rounded-xl bg-zinc-900 p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map(([k, l]) => (
        <button key={String(k)} onClick={() => onChange(k)} className={`rounded-lg py-2 text-sm ${value === k ? 'bg-zinc-700 font-semibold' : 'text-zinc-400'}`}>{l}</button>
      ))}
    </div>
  )
}

export const MACRO_COLORS = { p: '#338ced', c: '#d28e05', f: '#e24d8b' } as const

/** Barra de progreso de un macro frente a su objetivo */
export function MacroBar({ label, value, goal, color, unit = 'g' }: { label: string; value: number; goal: number; color: string; unit?: string }) {
  const pct = goal > 0 ? Math.min(1, value / goal) : 0
  const over = goal > 0 && value > goal * 1.1
  return (
    <div>
      <div className="flex justify-between text-xs mb-1">
        <span className="text-zinc-300">{label}</span>
        <span className={`tabular-nums ${over ? 'text-amber-300' : 'text-zinc-400'}`}>{Math.round(value)}{goal > 0 && ` / ${Math.round(goal)}`} {unit}</span>
      </div>
      <div className="h-2 rounded-full bg-zinc-800 overflow-hidden"><div className="h-2 rounded-full" style={{ width: `${pct * 100}%`, background: color }} /></div>
    </div>
  )
}

/** Anillo de calorías */
export function Ring({ value, goal, size = 128 }: { value: number; goal: number; size?: number }) {
  const r = 52, c = 2 * Math.PI * r
  const pct = goal > 0 ? Math.min(1, value / goal) : 0
  const left = goal - value
  const over = left < 0
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg viewBox="0 0 120 120" width={size} height={size} className="-rotate-90">
        <circle cx="60" cy="60" r={r} fill="none" stroke="#27272a" strokeWidth="10" />
        <circle cx="60" cy="60" r={r} fill="none" stroke={over ? '#f59e0b' : '#fb923c'} strokeWidth="10" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - pct)} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-2xl font-bold tabular-nums">{Math.round(Math.abs(left)).toLocaleString('es-ES')}</span>
        <span className="text-[11px] text-zinc-400">{over ? 'kcal de más' : 'kcal restantes'}</span>
      </div>
    </div>
  )
}

export function GearButton({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} className="p-2 text-zinc-400" aria-label="Ajustes">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></svg>
    </button>
  )
}
