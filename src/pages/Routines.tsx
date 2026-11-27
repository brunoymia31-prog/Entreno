import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { db, type Routine } from '../db'
import { ExercisePicker } from '../components/ExercisePicker'
import { Button, Card, Empty, Header, inputCls } from '../components/ui'
import { startWorkout } from '../workouts'
import { fmtClock } from '../util'

export function RoutineList() {
  const nav = useNavigate()
  const routines = useLiveQuery(() => db.routines.orderBy('name').toArray(), [])
  const exercises = useLiveQuery(() => db.exercises.toArray(), []) ?? []
  return (
    <>
      <Header title="Rutinas" right={<Button className="py-2" onClick={() => nav('/rutinas/nueva')}>+ Nueva</Button>} />
      <div className="p-4 space-y-2">
        {routines?.length === 0 && <Empty>Crea rutinas con tus ejercicios, series y descansos para empezar cada entreno en un toque.</Empty>}
        {routines?.map((r) => (
          <Card key={r.id} onClick={() => nav(`/rutinas/${r.id}`)}>
            <p className="font-semibold">{r.name}</p>
            <p className="text-sm text-zinc-400 mt-1 line-clamp-2">
              {r.items.map((i) => exercises.find((e) => e.id === i.exerciseId)?.name).filter(Boolean).join(' · ') || 'Sin ejercicios'}
            </p>
          </Card>
        ))}
      </div>
    </>
  )
}

export function RoutineEdit() {
  const { id } = useParams()
  const nav = useNavigate()
  const isNew = id === 'nueva'
  const [r, setR] = useState<Routine>({ name: '', items: [], createdAt: Date.now() })
  const [picker, setPicker] = useState(false)
  const exercises = useLiveQuery(() => db.exercises.toArray(), []) ?? []

  useEffect(() => { if (!isNew) db.routines.get(Number(id)).then((x) => x && setR(x)) }, [id, isNew])

  const setItem = (i: number, patch: Partial<Routine['items'][number]>) =>
    setR((x) => ({ ...x, items: x.items.map((it, j) => (j === i ? { ...it, ...patch } : it)) }))
  const move = (i: number, d: number) => setR((x) => {
    const items = [...x.items]; const [it] = items.splice(i, 1); items.splice(i + d, 0, it); return { ...x, items }
  })

  async function save() {
    const data = { ...r, name: r.name.trim() || 'Rutina sin nombre' }
    const newId = await db.routines.put(data)
    return newId as number
  }

  async function remove() {
    if (!confirm('¿Borrar esta rutina? Tu historial no se borra.')) return
    await db.routines.delete(r.id!)
    nav(-1)
  }

  return (
    <>
      <Header title={isNew ? 'Nueva rutina' : 'Editar rutina'} back
        right={<Button className="py-2" onClick={async () => { await save(); nav(-1) }}>Guardar</Button>} />
      <div className="p-4 space-y-3 pb-28">
        <input className={inputCls + ' text-lg font-semibold'} placeholder="Nombre (p. ej. Torso A)" value={r.name}
          onChange={(e) => setR({ ...r, name: e.target.value })} />

        {r.items.map((it, i) => (
          <Card key={i} className="p-3">
            <div className="flex items-center gap-1 mb-2">
              <p className="font-semibold flex-1">{exercises.find((e) => e.id === it.exerciseId)?.name}</p>
              <button className="p-2 text-zinc-400 disabled:opacity-20" disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
              <button className="p-2 text-zinc-400 disabled:opacity-20" disabled={i === r.items.length - 1} onClick={() => move(i, 1)}>↓</button>
              <button className="p-2 text-red-400" onClick={() => setR({ ...r, items: r.items.filter((_, j) => j !== i) })}>✕</button>
            </div>
            <div className="grid grid-cols-3 gap-2 text-sm">
              <label className="space-y-1"><span className="text-zinc-400">Series</span>
                <input inputMode="numeric" className={inputCls + ' py-2 text-center'} value={it.sets}
                  onChange={(e) => setItem(i, { sets: Math.min(20, parseInt(e.target.value) || 0) })} /></label>
              <label className="space-y-1"><span className="text-zinc-400">Reps</span>
                <input className={inputCls + ' py-2 text-center'} value={it.reps} placeholder="8-12"
                  onChange={(e) => setItem(i, { reps: e.target.value })} /></label>
              <label className="space-y-1"><span className="text-zinc-400">Descanso</span>
                <select className={inputCls + ' py-2'} value={it.rest} onChange={(e) => setItem(i, { rest: Number(e.target.value) })}>
                  {[0, 45, 60, 90, 120, 150, 180, 240, 300].map((s) => <option key={s} value={s}>{s ? fmtClock(s) : 'Sin'}</option>)}
                </select></label>
            </div>
          </Card>
        ))}

        <Button variant="soft" className="w-full" onClick={() => setPicker(true)}>+ Añadir ejercicio</Button>
        {!isNew && (
          <>
            <Button className="w-full" onClick={async () => { const rid = await save(); const routine = await db.routines.get(rid); nav(`/entreno/${await startWorkout(routine)}`) }}>Empezar ahora</Button>
            <Button variant="danger" className="w-full" onClick={remove}>Borrar rutina</Button>
          </>
        )}
      </div>
      <ExercisePicker open={picker} onClose={() => setPicker(false)}
        onPick={(eid) => setR((x) => ({ ...x, items: [...x.items, { exerciseId: eid, sets: 3, reps: '8-12', rest: 120 }] }))} />
    </>
  )
}
