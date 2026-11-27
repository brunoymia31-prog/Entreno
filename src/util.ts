import type { NavigateFunction } from 'react-router-dom'

export const fmtDate = (t: number | Date, opts: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }) =>
  new Date(t).toLocaleDateString('es-ES', opts)

export const fmtNum = (n: number, d = 1) => n.toLocaleString('es-ES', { maximumFractionDigits: d })
export const r0 = (n: number) => Math.round(n).toLocaleString('es-ES')

/** Fecha local en formato YYYY-MM-DD */
export function dkey(d: Date | number = new Date()) {
  const x = new Date(d)
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
}
export const fromKey = (k: string) => new Date(k + 'T12:00')
export const addDays = (k: string, n: number) => { const d = fromKey(k); d.setDate(d.getDate() + n); return dkey(d) }

export function dayLabel(k: string) {
  const today = dkey()
  if (k === today) return 'Hoy'
  if (k === addDays(today, -1)) return 'Ayer'
  if (k === addDays(today, 1)) return 'Mañana'
  return fmtDate(fromKey(k))
}

export const parseNum = (s: string) => {
  const n = parseFloat(s.replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

export function download(filename: string, text: string) {
  const blob = new Blob([text], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Vuelve atrás; si no hay historial (enlace abierto directamente), va a la ruta indicada */
export function goBack(nav: NavigateFunction, fallback = '/') {
  if ((window.history.state?.idx ?? 0) > 0) nav(-1)
  else nav(fallback, { replace: true })
}
