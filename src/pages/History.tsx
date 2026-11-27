import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate, useParams } from 'react-router-dom'
import { db, e1rm } from '../db'
import { Button, Card, Empty, Header } from '../components/ui'
import { emptySet, workoutStats } from '../workouts'
import { fmtDate, fmtDuration, fmtNum, fmtTime } from '../util'

export function HistoryList() {
  const nav = useNavigate()
  const workouts = useLiveQuery(() => db.workouts.orderBy('startedAt').reverse().filter((w) => !!w.endedAt).toArray(), [])
  const exercises = useLiveQuery(() => db.exercises.toArray(), []) ?? []

  let lastMonth = ''
  return (
    <>
      <Header title="Historial" />
      <div className="p-4 space-y-2">
        {workouts?.length === 0 && <Empty>Aquí aparecerán tus entrenos terminados.</Empty>}
        {workouts?.map((w) => {
          const st = workoutStats(w)
          const month = fmtDate(w.startedAt, { month: 'long', year: 'numeric' })
          const showMonth = month !== lastMonth
          lastMonth = month
          return (
            <div key={w.id}>
              {showMonth && <h2 className="text-sm font-semibold text-zinc-500 uppercase tracking-wide mt-4 mb-2 first:mt-0">{month}</h2>}
              <Card onClick={() => nav(`/historial/${w.id}`)}>
                <div className="flex justify-between gap-2">
                  <p className="font-semibold">{w.name}</p>
                  <p className="text-sm text-zinc-400 shrink-0">{fmtDate(w.startedAt)}</p>
                </div>
                <p className="text-sm text-zinc-400 mt-1">{fmtDuration(w.endedAt! - w.startedAt)} · {st.sets} series · {fmtNum(st.volume, 0)} kg</p>
                <p className="text-sm text-zinc-500 mt-1 line-clamp-1">{w.entries.map((e) => exercises.find((x) => x.id === e.exerciseId)?.name).join(', ')}</p>
              </Card>
            </div>
          )
        })}
      </div>
    </>
  )
}

export function WorkoutDetail() {
  const id = Number(useParams().id)
  const nav = useNavigate()
  const w = useLiveQuery(() => db.workouts.get(id), [id])
  const exercises = useLiveQuery(() => db.exercises.toArray(), []) ?? []
  if (!w) return <Header title="" back />
  const st = workoutStats(w)

  async function repeat() {
    if (await db.workouts.filter((x) => !x.endedAt).count()) { alert('Ya tienes un entreno en curso.'); return }
    const nid = await db.workouts.add({
      name: w!.name, routineId: w!.routineId, startedAt: Date.now(),
      entries: w!.entries.map((e) => ({ exerciseId: e.exerciseId, rest: e.rest, target: e.target, sets: e.sets.map(emptySet) })),
    })
    nav(`/entreno/${nid}`)
  }

  async function remove() {
    if (!confirm('¿Borrar este entreno del historial?')) return
    await db.workouts.delete(id)
    nav(-1)
  }

  return (
    <>
      <Header title={w.name} back />
      <div className="p-4 space-y-3">
        <p className="text-zinc-400 text-sm">{fmtDate(w.startedAt, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · {fmtTime(w.startedAt)}</p>
        <div className="grid grid-cols-3 gap-2">
          <Card className="p-3"><p className="text-xs text-zinc-400">Duración</p><p className="font-bold mt-1">{fmtDuration((w.endedAt ?? Date.now()) - w.startedAt)}</p></Card>
          <Card className="p-3"><p className="text-xs text-zinc-400">Series</p><p className="font-bold mt-1">{st.sets}</p></Card>
          <Card className="p-3"><p className="text-xs text-zinc-400">Volumen</p><p className="font-bold mt-1">{fmtNum(st.volume, 0)} kg</p></Card>
        </div>
        {w.notes && <Card className="text-sm text-zinc-300 whitespace-pre-wrap">{w.notes}</Card>}
        {w.entries.map((e, i) => {
          const best = Math.max(...e.sets.map((s) => e1rm(s.weight ?? 0, s.reps ?? 0)))
          return (
            <Card key={i}>
              <p className="font-semibold text-lime-300">{exercises.find((x) => x.id === e.exerciseId)?.name}</p>
              {e.note && <p className="text-sm text-zinc-400 italic mt-1">{e.note}</p>}
              <table className="w-full text-sm mt-2">
                <tbody>
                  {e.sets.map((s, j) => (
                    <tr key={j} className="border-t border-zinc-800">
                      <td className="py-1.5 text-zinc-500 w-8">{j + 1}</td>
                      <td className="py-1.5">{fmtNum(s.weight ?? 0)} kg × {s.reps}</td>
                      <td className="py-1.5 text-zinc-500 text-right">{s.rir != null ? `RIR ${s.rir}` : ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {best > 0 && <p className="text-xs text-zinc-500 mt-2">1RM estimado: {fmtNum(best)} kg</p>}
            </Card>
          )
        })}
        <Button variant="soft" className="w-full" onClick={repeat}>Repetir este entreno</Button>
        <Button variant="danger" className="w-full" onClick={remove}>Borrar entreno</Button>
      </div>
    </>
  )
}
