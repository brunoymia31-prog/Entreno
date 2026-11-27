import { db, type Routine, type SetLog, type Workout, type WorkoutEntry } from './db'

export const emptySet = (): SetLog => ({ weight: null, reps: null, rir: null, done: false })

export async function activeWorkout() {
  return db.workouts.filter((w) => !w.endedAt).first()
}

export async function startWorkout(routine?: Routine): Promise<number> {
  const current = await activeWorkout()
  if (current) return current.id!
  const entries: WorkoutEntry[] = (routine?.items ?? []).map((it) => ({
    exerciseId: it.exerciseId,
    rest: it.rest,
    target: it.reps,
    sets: Array.from({ length: Math.max(1, it.sets) }, emptySet),
  }))
  const now = new Date()
  const name = routine?.name ?? `Entreno ${now.toLocaleDateString('es-ES', { weekday: 'long' })}`
  return (await db.workouts.add({ name, routineId: routine?.id, startedAt: Date.now(), entries })) as number
}

/** Series de la última sesión terminada que incluyó cada ejercicio */
export async function previousSets(exerciseIds: number[], excludeId?: number) {
  const out = new Map<number, SetLog[]>()
  const pending = new Set(exerciseIds)
  if (!pending.size) return out
  await db.workouts.orderBy('startedAt').reverse().until(() => pending.size === 0).each((w: Workout) => {
    if (!w.endedAt || w.id === excludeId) return
    for (const e of w.entries) {
      if (pending.has(e.exerciseId)) {
        const done = e.sets.filter((s) => s.done)
        if (done.length) { out.set(e.exerciseId, done); pending.delete(e.exerciseId) }
      }
    }
  })
  return out
}

export function workoutStats(w: Workout) {
  let volume = 0, sets = 0
  for (const e of w.entries) for (const s of e.sets) {
    if (!s.done) continue
    sets++
    volume += (s.weight ?? 0) * (s.reps ?? 0)
  }
  return { volume, sets, exercises: w.entries.filter((e) => e.sets.some((s) => s.done)).length }
}

export const parseNum = (v: string): number | null => {
  const n = parseFloat(v.replace(',', '.'))
  return Number.isFinite(n) ? n : null
}
