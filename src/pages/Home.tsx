import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate } from 'react-router-dom'
import { db } from '../db'
import { Button, Card, Header } from '../components/ui'
import { startWorkout, workoutStats } from '../workouts'
import { fmtDuration, fmtNum, startOfWeek } from '../util'

export default function Home() {
  const nav = useNavigate()
  const active = useLiveQuery(() => db.workouts.filter((w) => !w.endedAt).first(), [])
  const routines = useLiveQuery(() => db.routines.orderBy('name').toArray(), []) ?? []
  const week = useLiveQuery(() => db.workouts.where('startedAt').aboveOrEqual(startOfWeek()).filter((w) => !!w.endedAt).toArray(), []) ?? []
  const total = useLiveQuery(() => db.workouts.filter((w) => !!w.endedAt).count(), []) ?? 0

  const weekVol = week.reduce((a, w) => a + workoutStats(w).volume, 0)
  const lastBackup = Number(localStorage.getItem('lastBackup') || 0)
  const needBackup = total >= 3 && Date.now() - lastBackup > 7 * 86400000

  const go = async (r?: (typeof routines)[number]) => nav(`/entreno/${await startWorkout(r)}`)

  return (
    <>
      <Header title="Entrenar" right={
        <button onClick={() => nav('/ajustes')} className="p-2 text-zinc-400" aria-label="Ajustes">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></svg>
        </button>
      } />
      <div className="p-4 space-y-4">
        {active && (
          <Card className="border-lime-400/40 bg-lime-400/10" onClick={() => nav(`/entreno/${active.id}`)}>
            <p className="text-sm text-lime-300">Entreno en curso · {fmtDuration(Date.now() - active.startedAt)}</p>
            <p className="text-lg font-semibold mt-1">{active.name}</p>
            <p className="text-sm text-zinc-400 mt-1">Toca para continuar</p>
          </Card>
        )}

        {needBackup && (
          <Card className="border-amber-400/30" onClick={() => nav('/ajustes')}>
            <p className="text-sm"><span className="font-semibold text-amber-300">⚠ Copia de seguridad:</span> hace más de una semana que no guardas una. Toca para hacerla.</p>
          </Card>
        )}

        <div className="grid grid-cols-2 gap-3">
          <Card><p className="text-xs text-zinc-400">Entrenos esta semana</p><p className="text-3xl font-bold mt-1">{week.length}</p></Card>
          <Card><p className="text-xs text-zinc-400">Volumen semanal</p><p className="text-3xl font-bold mt-1">{fmtNum(weekVol / 1000)}<span className="text-base font-medium text-zinc-400"> t</span></p></Card>
        </div>

        {!active && <Button className="w-full text-lg py-4" onClick={() => go()}>Empezar entreno vacío</Button>}

        <section>
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-semibold text-zinc-300">Empezar desde rutina</h2>
            <button className="text-sm text-lime-400" onClick={() => nav('/rutinas/nueva')}>+ Nueva</button>
          </div>
          {routines.length === 0 ? (
            <Card onClick={() => nav('/rutinas/nueva')}><p className="text-zinc-400 text-sm">Aún no tienes rutinas. Crea tu primera (p. ej. «Torso A», «Pierna») para empezar más rápido.</p></Card>
          ) : (
            <div className="space-y-2">
              {routines.map((r) => (
                <Card key={r.id} onClick={() => !active && go(r)} className={active ? 'opacity-50' : ''}>
                  <p className="font-semibold">{r.name}</p>
                  <p className="text-sm text-zinc-400 mt-0.5">{r.items.length} ejercicios · {r.items.reduce((a, i) => a + i.sets, 0)} series</p>
                </Card>
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  )
}
