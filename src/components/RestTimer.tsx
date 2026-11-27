import { useEffect, useState, useSyncExternalStore } from 'react'
import { useLocation } from 'react-router-dom'
import { fmtClock } from '../util'

// Estado global del temporizador de descanso (sobrevive a recargas)
type State = { end: number; total: number } | null
let state: State = JSON.parse(localStorage.getItem('rest') || 'null')
const subs = new Set<() => void>()
const emit = () => { localStorage.setItem('rest', JSON.stringify(state)); subs.forEach((f) => f()) }
let audio: AudioContext | null = null

export const restTimer = {
  start(sec: number) {
    if (sec <= 0) return
    try { audio ??= new AudioContext(); audio.resume() } catch { /* sin audio */ }
    state = { end: Date.now() + sec * 1000, total: sec }
    emit()
  },
  add(sec: number) { if (state) { state = { end: state.end + sec * 1000, total: Math.max(state.total + sec, 1) }; emit() } },
  stop() { state = null; emit() },
}

function beep() {
  try {
    navigator.vibrate?.([300, 150, 300])
    if (!audio) return
    const t = audio.currentTime
    for (const off of [0, 0.25, 0.5]) {
      const o = audio.createOscillator(), g = audio.createGain()
      o.frequency.value = 880
      g.gain.setValueAtTime(0.25, t + off); g.gain.exponentialRampToValueAtTime(0.001, t + off + 0.2)
      o.connect(g).connect(audio.destination); o.start(t + off); o.stop(t + off + 0.2)
    }
  } catch { /* noop */ }
}

export function RestTimerBar() {
  const s = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => state)
  const [, tick] = useState(0)
  const inWorkout = useLocation().pathname.startsWith('/entreno/')
  useEffect(() => {
    if (!s) return
    const i = setInterval(() => {
      if (Date.now() >= s.end) { beep(); restTimer.stop() } else tick((n) => n + 1)
    }, 250)
    return () => clearInterval(i)
  }, [s])
  if (!s) return null
  const left = (s.end - Date.now()) / 1000
  const pct = Math.max(0, Math.min(1, left / s.total))
  return (
    <div className={`fixed left-3 right-3 max-w-lg mx-auto ${inWorkout ? 'bottom-[calc(0.75rem+env(safe-area-inset-bottom))]' : 'bottom-[calc(4.5rem+env(safe-area-inset-bottom))]'} z-30 rounded-2xl bg-zinc-800 border border-zinc-700 shadow-xl overflow-hidden`}>
      <div className="h-1 bg-lime-400 transition-[width] duration-200" style={{ width: `${pct * 100}%` }} />
      <div className="flex items-center gap-2 px-3 py-2">
        <span className="text-xs text-zinc-400">Descanso</span>
        <span className="text-2xl font-bold tabular-nums flex-1">{fmtClock(left)}</span>
        <button className="rounded-lg bg-zinc-700 px-3 py-2 text-sm" onClick={() => restTimer.add(-15)}>−15</button>
        <button className="rounded-lg bg-zinc-700 px-3 py-2 text-sm" onClick={() => restTimer.add(15)}>+15</button>
        <button className="rounded-lg bg-zinc-700 px-3 py-2 text-sm" onClick={() => restTimer.stop()}>Saltar</button>
      </div>
    </div>
  )
}
