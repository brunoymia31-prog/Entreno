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
    primary: 'bg-lime-400 text-zinc-950 active:bg-lime-300',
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

export const inputCls = 'w-full rounded-xl bg-zinc-800 border border-zinc-700/50 px-3 py-3 outline-none focus:border-lime-400/70'
