import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { db, type SetLog, type Workout as W, type WorkoutEntry } from '../db'
import { ExercisePicker } from '../components/ExercisePicker'
import { restTimer } from '../components/RestTimer'
import { Button, Header, Sheet, inputCls } from '../components/ui'
import { emptySet, parseNum, previousSets, workoutStats } from '../workouts'
import { fmtClock, fmtNum } from '../util'

export default function Workout() {
  const id = Number(useParams().id)
  const nav = useNavigate()
  const [w, setW] = useState<W | null>(null)
  const [prev, setPrev] = useState<Map<number, SetLog[]>>(new Map())
  const [picker, setPicker] = useState<{ mode: 'add' } | { mode: 'swap'; index: number } | null>(null)
  const [menu, setMenu] = useState<number | null>(null)
  const [finishing, setFinishing] = useState(false)
  const exercises = useLiveQuery(() => db.exercises.toArray(), []) ?? []
  const exName = (eid: number) => exercises.find((e) => e.id === eid)?.name ?? '…'
  const [, tick] = useState(0)
  const saveT = useRef<number | undefined>(undefined)

  useEffect(() => { db.workouts.get(id).then((x) => setW(x ?? null)) }, [id])
  useEffect(() => { const i = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(i) }, [])
  const exIds = w?.entries.map((e) => e.exerciseId).join(',')
  useEffect(() => {
    if (w) previousSets(w.entries.map((e) => e.exerciseId), w.id).then(setPrev)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exIds])

  if (!w) return <Header title="Cargando…" back />

  const update = (fn: (w: W) => W) => {
    setW((cur) => {
      const next = fn(structuredClone(cur!))
      clearTimeout(saveT.current)
      saveT.current = window.setTimeout(() => db.workouts.put(next), 150)
      return next
    })
  }
  const setEntry = (i: number, fn: (e: WorkoutEntry) => void) => update((x) => { fn(x.entries[i]); return x })

  function toggleDone(ei: number, si: number) {
    const e = w!.entries[ei], s = e.sets[si]
    const p = prev.get(e.exerciseId)?.[si] ?? prev.get(e.exerciseId)?.at(-1)
    const prevRow = e.sets[si - 1]
    const willBeDone = !s.done
    setEntry(ei, (en) => {
      const t = en.sets[si]
      if (willBeDone) {
        t.weight ??= prevRow?.weight ?? p?.weight ?? 0
        t.reps ??= prevRow?.reps ?? p?.reps ?? null
        if (t.reps == null) return
      }
      t.done = willBeDone
    })
    if (willBeDone && (s.reps ?? prevRow?.reps ?? p?.reps) != null) restTimer.start(e.rest)
  }

  async function finish() {
    const cleaned: W = {
      ...w!,
      endedAt: Date.now(),
      entries: w!.entries.map((e) => ({ ...e, sets: e.sets.filter((s) => s.done) })).filter((e) => e.sets.length),
    }
    clearTimeout(saveT.current)
    await db.workouts.put(cleaned)
    restTimer.stop()
    nav(`/historial/${cleaned.id}`, { replace: true })
  }

  async function discard() {
    if (!confirm('¿Descartar este entreno? Se perderá lo registrado.')) return
    clearTimeout(saveT.current)
    await db.workouts.delete(w!.id!)
    restTimer.stop()
    nav('/', { replace: true })
  }

  const stats = workoutStats(w)
  const pending = w.entries.reduce((a, e) => a + e.sets.filter((s) => !s.done).length, 0)

  return (
    <>
      <Header title={<span className="tabular-nums">{fmtClock((Date.now() - w.startedAt) / 1000)}</span>} back
        right={<Button className="py-2" onClick={() => setFinishing(true)}>Terminar</Button>} />
      <div className="p-4 space-y-4 pb-40">
        <input className="bg-transparent text-2xl font-bold w-full outline-none" value={w.name}
          onChange={(e) => update((x) => ({ ...x, name: e.target.value }))} />
        <p className="text-sm text-zinc-400 -mt-2">{stats.sets} series · {fmtNum(stats.volume, 0)} kg de volumen</p>

        {w.entries.map((e, ei) => {
          const p = prev.get(e.exerciseId)
          return (
            <section key={ei} className="rounded-2xl bg-zinc-900 border border-zinc-800/60 p-3">
              <div className="flex items-start gap-2 mb-2">
                <div className="flex-1">
                  <h3 className="font-semibold text-lime-300">{exName(e.exerciseId)}</h3>
                  <p className="text-xs text-zinc-500">
                    {e.target && <>Objetivo {e.target} reps · </>}Descanso {fmtClock(e.rest)}
                  </p>
                </div>
                <button className="px-2 py-1 text-zinc-400 text-xl leading-none" onClick={() => setMenu(ei)} aria-label="Opciones">⋯</button>
              </div>
              {e.note !== undefined && (
                <input className="w-full bg-zinc-800/60 rounded-lg px-2 py-1.5 text-sm mb-2 outline-none" placeholder="Nota (técnica, sensaciones…)"
                  value={e.note} onChange={(ev) => setEntry(ei, (en) => { en.note = ev.target.value })} />
              )}
              <div className="grid grid-cols-[1.6rem_1fr_4rem_3.5rem_3rem_2.75rem] gap-1.5 items-center text-xs text-zinc-500 px-0.5 mb-1">
                <span>#</span><span>Anterior</span><span className="text-center">kg</span><span className="text-center">Reps</span><span className="text-center">RIR</span><span />
              </div>
              {e.sets.map((s, si) => {
                const ps = p?.[si]
                const ph = e.sets[si - 1]
                return (
                  <div key={si} className={`grid grid-cols-[1.6rem_1fr_4rem_3.5rem_3rem_2.75rem] gap-1.5 items-center py-1 rounded-lg ${s.done ? 'bg-lime-400/10' : ''}`}>
                    <span className="text-center text-sm text-zinc-400">{si + 1}</span>
                    <span className="text-sm text-zinc-500 truncate">{ps ? `${fmtNum(ps.weight ?? 0)} × ${ps.reps}` : '—'}</span>
                    <NumIn value={s.weight} placeholder={fmtNum(ph?.weight ?? ps?.weight ?? 0)} onChange={(v) => setEntry(ei, (en) => { en.sets[si].weight = v })} />
                    <NumIn value={s.reps} int placeholder={String(ph?.reps ?? ps?.reps ?? '')} onChange={(v) => setEntry(ei, (en) => { en.sets[si].reps = v })} />
                    <NumIn value={s.rir} int placeholder="" onChange={(v) => setEntry(ei, (en) => { en.sets[si].rir = v })} />
                    <button onClick={() => toggleDone(ei, si)} aria-label="Hecha"
                      className={`h-10 rounded-lg flex items-center justify-center ${s.done ? 'bg-lime-400 text-zinc-950' : 'bg-zinc-800 text-zinc-500'}`}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M5 12l5 5 9-10" /></svg>
                    </button>
                  </div>
                )
              })}
              <div className="flex gap-2 mt-2">
                <Button variant="soft" className="flex-1 py-2 text-sm" onClick={() => setEntry(ei, (en) => { en.sets.push(emptySet()) })}>+ Serie</Button>
                {e.sets.length > 1 && (
                  <Button variant="ghost" className="py-2 text-sm" onClick={() => setEntry(ei, (en) => { en.sets.pop() })}>− Serie</Button>
                )}
              </div>
            </section>
          )
        })}

        <Button variant="soft" className="w-full" onClick={() => setPicker({ mode: 'add' })}>+ Añadir ejercicio</Button>
        <Button variant="danger" className="w-full" onClick={discard}>Descartar entreno</Button>
      </div>

      <ExercisePicker open={!!picker} onClose={() => setPicker(null)} onPick={(eid) => {
        if (picker?.mode === 'swap') setEntry(picker.index, (en) => { en.exerciseId = eid })
        else update((x) => { x.entries.push({ exerciseId: eid, rest: 120, sets: [emptySet(), emptySet(), emptySet()] }); return x })
      }} />

      <Sheet open={menu != null} onClose={() => setMenu(null)} title={menu != null ? exName(w.entries[menu].exerciseId) : ''}>
        {menu != null && (
          <div className="space-y-2">
            <p className="text-sm text-zinc-400">Descanso entre series</p>
            <div className="grid grid-cols-4 gap-2">
              {[60, 90, 120, 150, 180, 240, 300, 0].map((r) => (
                <button key={r} onClick={() => setEntry(menu, (en) => { en.rest = r })}
                  className={`rounded-lg py-2 text-sm ${w.entries[menu].rest === r ? 'bg-lime-400 text-zinc-950' : 'bg-zinc-800'}`}>
                  {r ? fmtClock(r) : 'Sin'}
                </button>
              ))}
            </div>
            <Button variant="soft" className="w-full" onClick={() => { setEntry(menu, (en) => { en.note ??= '' }); setMenu(null) }}>Añadir nota</Button>
            <Button variant="soft" className="w-full" onClick={() => { setPicker({ mode: 'swap', index: menu }); setMenu(null) }}>Cambiar ejercicio</Button>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="soft" disabled={menu === 0} onClick={() => { update((x) => { const [it] = x.entries.splice(menu, 1); x.entries.splice(menu - 1, 0, it); return x }); setMenu(null) }}>↑ Subir</Button>
              <Button variant="soft" disabled={menu === w.entries.length - 1} onClick={() => { update((x) => { const [it] = x.entries.splice(menu, 1); x.entries.splice(menu + 1, 0, it); return x }); setMenu(null) }}>↓ Bajar</Button>
            </div>
            <Button variant="danger" className="w-full" onClick={() => { update((x) => { x.entries.splice(menu, 1); return x }); setMenu(null) }}>Quitar ejercicio</Button>
          </div>
        )}
      </Sheet>

      <Sheet open={finishing} onClose={() => setFinishing(false)} title="Terminar entreno">
        <div className="space-y-3">
          {pending > 0 && <p className="text-sm text-amber-300">Hay {pending} series sin marcar; no se guardarán.</p>}
          <textarea className={inputCls} rows={3} placeholder="Notas del entreno (opcional)" value={w.notes ?? ''}
            onChange={(e) => update((x) => ({ ...x, notes: e.target.value }))} />
          <Button className="w-full" disabled={stats.sets === 0} onClick={finish}>Guardar entreno</Button>
          {stats.sets === 0 && <p className="text-xs text-zinc-500 text-center">Marca al menos una serie como hecha.</p>}
        </div>
      </Sheet>
    </>
  )
}

function NumIn({ value, onChange, placeholder, int }: { value: number | null; onChange: (v: number | null) => void; placeholder: string; int?: boolean }) {
  const [txt, setTxt] = useState(value == null ? '' : fmtNum(value, 2))
  useEffect(() => {
    if (parseNum(txt) !== value) setTxt(value == null ? '' : fmtNum(value, 2))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])
  return (
    <input inputMode={int ? 'numeric' : 'decimal'} value={txt} placeholder={placeholder}
      onFocus={(e) => e.target.select()}
      onChange={(e) => { const t = e.target.value.replace(/[^\d.,]/g, ''); setTxt(t); onChange(parseNum(t)) }}
      className="h-10 w-full min-w-0 rounded-lg bg-zinc-800 text-center text-base outline-none focus:ring-2 focus:ring-lime-400/60 placeholder:text-zinc-600" />
  )
}
