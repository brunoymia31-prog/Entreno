import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { db, e1rm, MUSCLES } from '../db'
import { LineChart } from '../components/LineChart'
import { Button, Card, Empty, Header, inputCls } from '../components/ui'
import { parseNum } from '../workouts'
import { fmtDate, fmtNum } from '../util'

type Tab = 'ejercicio' | 'musculos' | 'peso'
type Metric = 'e1rm' | 'max' | 'vol'
const short = (x: number) => fmtDate(x, { day: 'numeric', month: 'short' })

export default function Progress() {
  const [tab, setTab] = useState<Tab>('ejercicio')
  return (
    <>
      <Header title="Progreso" />
      <div className="px-4 pt-3">
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-zinc-900 p-1">
          {([['ejercicio', 'Ejercicios'], ['musculos', 'Músculos'], ['peso', 'Peso corporal']] as const).map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} className={`rounded-lg py-2 text-sm ${tab === k ? 'bg-zinc-700 font-semibold' : 'text-zinc-400'}`}>{l}</button>
          ))}
        </div>
      </div>
      <div className="p-4 space-y-4">
        {tab === 'ejercicio' && <ExerciseProgress />}
        {tab === 'musculos' && <MuscleVolume />}
        {tab === 'peso' && <BodyWeightView />}
      </div>
    </>
  )
}

function ExerciseProgress() {
  const workouts = useLiveQuery(() => db.workouts.orderBy('startedAt').filter((w) => !!w.endedAt).toArray(), []) ?? []
  const exercises = useLiveQuery(() => db.exercises.toArray(), []) ?? []
  const [sel, setSel] = useState<number | null>(null)
  const [metric, setMetric] = useState<Metric>('e1rm')

  const used = useMemo(() => {
    const count = new Map<number, number>()
    workouts.forEach((w) => w.entries.forEach((e) => count.set(e.exerciseId, (count.get(e.exerciseId) ?? 0) + 1)))
    return exercises.filter((e) => count.has(e.id!)).sort((a, b) => count.get(b.id!)! - count.get(a.id!)!)
  }, [workouts, exercises])

  const exId = sel ?? used[0]?.id
  const sessions = useMemo(() => workouts.flatMap((w) => {
    const sets = w.entries.filter((e) => e.exerciseId === exId).flatMap((e) => e.sets).filter((s) => (s.reps ?? 0) > 0)
    if (!sets.length) return []
    const best = sets.reduce((a, s) => (e1rm(s.weight ?? 0, s.reps!) > e1rm(a.weight ?? 0, a.reps!) ? s : a))
    return [{
      date: w.startedAt,
      e1rm: e1rm(best.weight ?? 0, best.reps!),
      max: Math.max(...sets.map((s) => s.weight ?? 0)),
      vol: sets.reduce((a, s) => a + (s.weight ?? 0) * s.reps!, 0),
      top: `${fmtNum(best.weight ?? 0)} × ${best.reps}`,
      sets: sets.length,
    }]
  }), [workouts, exId])

  if (!used.length) return <Empty>Termina tu primer entreno y aquí verás la evolución de cada ejercicio.</Empty>

  const pr = (k: Metric) => Math.max(...sessions.map((s) => s[k]))
  const unitLabel = { e1rm: '1RM estimado', max: 'Peso máximo', vol: 'Volumen' }[metric]

  return (
    <>
      <select className={inputCls} value={exId} onChange={(e) => setSel(Number(e.target.value))}>
        {used.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
      </select>
      <div className="grid grid-cols-3 gap-2">
        <Card className="p-3"><p className="text-xs text-zinc-400">Mejor 1RM est.</p><p className="font-bold text-lg mt-1">{fmtNum(pr('e1rm'))} kg</p></Card>
        <Card className="p-3"><p className="text-xs text-zinc-400">Peso máximo</p><p className="font-bold text-lg mt-1">{fmtNum(pr('max'))} kg</p></Card>
        <Card className="p-3"><p className="text-xs text-zinc-400">Sesiones</p><p className="font-bold text-lg mt-1">{sessions.length}</p></Card>
      </div>
      <Card>
        <div className="flex gap-1 mb-3">
          {([['e1rm', '1RM est.'], ['max', 'Peso máx.'], ['vol', 'Volumen']] as const).map(([k, l]) => (
            <button key={k} onClick={() => setMetric(k)} className={`rounded-full px-3 py-1 text-xs ${metric === k ? 'bg-zinc-100 text-zinc-950' : 'bg-zinc-800 text-zinc-400'}`}>{l}</button>
          ))}
        </div>
        <p className="text-sm text-zinc-400 mb-1">{unitLabel} (kg) por sesión</p>
        {sessions.length > 1
          ? <LineChart data={sessions.map((s) => ({ x: s.date, y: s[metric], label: `${short(s.date)} · mejor serie ${s.top}` }))} unit="kg" fmtX={short} />
          : <p className="text-sm text-zinc-500 py-6 text-center">Con dos sesiones o más verás la gráfica.</p>}
      </Card>
      <Card>
        <p className="font-semibold mb-2">Sesiones</p>
        <table className="w-full text-sm">
          <thead><tr className="text-zinc-500 text-left"><th className="font-normal pb-1">Fecha</th><th className="font-normal pb-1">Mejor serie</th><th className="font-normal pb-1 text-right">1RM est.</th></tr></thead>
          <tbody>
            {[...sessions].reverse().map((s) => (
              <tr key={s.date} className="border-t border-zinc-800">
                <td className="py-1.5">{short(s.date)}</td><td>{s.top} kg</td>
                <td className="text-right">{fmtNum(s.e1rm)}{s.e1rm === pr('e1rm') && <span className="ml-1 text-lime-300">🏆</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  )
}

function MuscleVolume() {
  const [days, setDays] = useState(7)
  const since = Date.now() - days * 86400000
  const workouts = useLiveQuery(() => db.workouts.where('startedAt').aboveOrEqual(since).filter((w) => !!w.endedAt).toArray(), [days]) ?? []
  const exercises = useLiveQuery(() => db.exercises.toArray(), []) ?? []
  const counts = new Map<string, number>()
  workouts.forEach((w) => w.entries.forEach((e) => {
    const m = exercises.find((x) => x.id === e.exerciseId)?.muscle ?? 'Otro'
    counts.set(m, (counts.get(m) ?? 0) + e.sets.length)
  }))
  const max = Math.max(1, ...counts.values())
  const rows = MUSCLES.filter((m) => m !== 'Cardio').map((m) => [m, counts.get(m) ?? 0] as const)
  return (
    <Card>
      <div className="flex items-center justify-between mb-3">
        <p className="font-semibold">Series por grupo muscular</p>
        <select className="bg-zinc-800 rounded-lg px-2 py-1 text-sm" value={days} onChange={(e) => setDays(Number(e.target.value))}>
          <option value={7}>7 días</option><option value={14}>14 días</option><option value={30}>30 días</option>
        </select>
      </div>
      <ul className="space-y-2">
        {rows.map(([m, n]) => (
          <li key={m} className="grid grid-cols-[6.5rem_1fr_2rem] items-center gap-2 text-sm">
            <span className="text-zinc-300">{m}</span>
            <div className="h-3 bg-zinc-800 rounded"><div className="h-3 rounded-r bg-[#338ced]" style={{ width: `${(n / max) * 100}%`, minWidth: n ? 4 : 0 }} /></div>
            <span className="text-right tabular-nums">{n}</span>
          </li>
        ))}
      </ul>
      <p className="text-xs text-zinc-500 mt-3">Referencia habitual para hipertrofia: 10–20 series semanales por grupo.</p>
    </Card>
  )
}

function BodyWeightView() {
  const entries = useLiveQuery(() => db.bodyweight.orderBy('date').toArray(), []) ?? []
  const [val, setVal] = useState('')
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10))

  async function add() {
    const w = parseNum(val)
    if (!w) return
    await db.bodyweight.add({ date: new Date(date + 'T09:00').getTime(), weight: w })
    setVal('')
  }

  const last = entries.at(-1)
  const weekAgo = entries.filter((e) => e.date <= (last?.date ?? 0) - 6 * 86400000).at(-1)
  // media móvil de 7 registros para suavizar las oscilaciones diarias
  const smooth = entries.map((e, i) => {
    const win = entries.slice(Math.max(0, i - 6), i + 1)
    return { x: e.date, y: win.reduce((a, b) => a + b.weight, 0) / win.length, label: `${short(e.date)} · ${fmtNum(e.weight)} kg (media ${fmtNum(win.reduce((a, b) => a + b.weight, 0) / win.length)})` }
  })

  return (
    <>
      <Card className="space-y-2">
        <p className="font-semibold">Registrar peso</p>
        <div className="flex gap-2">
          <input type="date" className={inputCls + ' flex-1'} value={date} onChange={(e) => setDate(e.target.value)} />
          <input inputMode="decimal" className={inputCls + ' w-24 text-center'} placeholder="kg" value={val} onChange={(e) => setVal(e.target.value)} />
        </div>
        <Button className="w-full" onClick={add} disabled={!parseNum(val)}>Guardar</Button>
      </Card>
      {last && (
        <div className="grid grid-cols-2 gap-2">
          <Card className="p-3"><p className="text-xs text-zinc-400">Último</p><p className="font-bold text-lg mt-1">{fmtNum(last.weight)} kg</p></Card>
          <Card className="p-3"><p className="text-xs text-zinc-400">Cambio 7 días</p><p className="font-bold text-lg mt-1">{weekAgo ? `${last.weight - weekAgo.weight >= 0 ? '+' : ''}${fmtNum(last.weight - weekAgo.weight)} kg` : '—'}</p></Card>
        </div>
      )}
      {entries.length > 1 && (
        <Card>
          <p className="text-sm text-zinc-400 mb-1">Peso (media de 7 registros)</p>
          <LineChart data={smooth} unit="kg" fmtX={short} />
        </Card>
      )}
      {entries.length > 0 && (
        <Card>
          <ul className="divide-y divide-zinc-800 text-sm">
            {[...entries].reverse().slice(0, 30).map((e) => (
              <li key={e.id} className="flex items-center py-2">
                <span className="flex-1 text-zinc-300">{fmtDate(e.date)}</span>
                <span className="font-semibold mr-3">{fmtNum(e.weight)} kg</span>
                <button className="text-zinc-500 px-2" onClick={() => db.bodyweight.delete(e.id!)} aria-label="Borrar">✕</button>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  )
}
