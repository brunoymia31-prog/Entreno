import Dexie, { type EntityTable } from 'dexie'
import { SEED_EXERCISES } from './seed'

export const MUSCLES = [
  'Pecho', 'Espalda', 'Hombros', 'Bíceps', 'Tríceps', 'Antebrazo',
  'Cuádriceps', 'Femoral', 'Glúteo', 'Gemelo', 'Abdomen', 'Cardio', 'Otro',
] as const
export type Muscle = (typeof MUSCLES)[number]

export interface Exercise {
  id?: number
  name: string
  muscle: Muscle
  custom?: boolean
  notes?: string
}

export interface RoutineItem {
  exerciseId: number
  sets: number
  reps: string // "8-12", "5", etc.
  rest: number // segundos
}

export interface Routine {
  id?: number
  name: string
  items: RoutineItem[]
  createdAt: number
}

export interface SetLog {
  weight: number | null
  reps: number | null
  rir: number | null
  done: boolean
}

export interface WorkoutEntry {
  exerciseId: number
  rest: number
  target?: string
  sets: SetLog[]
  note?: string
}

export interface Workout {
  id?: number
  name: string
  routineId?: number
  startedAt: number
  endedAt?: number
  entries: WorkoutEntry[]
  notes?: string
}

export interface BodyWeight {
  id?: number
  date: number
  weight: number
}

export const db = new Dexie('entreno') as Dexie & {
  exercises: EntityTable<Exercise, 'id'>
  routines: EntityTable<Routine, 'id'>
  workouts: EntityTable<Workout, 'id'>
  bodyweight: EntityTable<BodyWeight, 'id'>
}

db.version(1).stores({
  exercises: '++id, name, muscle',
  routines: '++id, name',
  workouts: '++id, startedAt, endedAt, routineId',
  bodyweight: '++id, date',
})

db.on('populate', (tx) => {
  tx.table('exercises').bulkAdd(SEED_EXERCISES.map(([name, muscle]) => ({ name, muscle })))
})

// Pide al navegador que no borre los datos (importante en iPhone)
export async function requestPersistence() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) {
      await navigator.storage.persist()
    }
  } catch { /* noop */ }
}

/** 1RM estimado (Epley) */
export const e1rm = (w: number, r: number) => (r <= 1 ? w : w * (1 + r / 30))

export const isValidSet = (s: SetLog) => s.done && (s.weight ?? 0) >= 0 && (s.reps ?? 0) > 0

export async function exportAll() {
  return {
    app: 'entreno',
    version: 1,
    exportedAt: new Date().toISOString(),
    exercises: await db.exercises.toArray(),
    routines: await db.routines.toArray(),
    workouts: await db.workouts.toArray(),
    bodyweight: await db.bodyweight.toArray(),
  }
}

export async function importAll(data: Awaited<ReturnType<typeof exportAll>>) {
  if (data?.app !== 'entreno') throw new Error('El archivo no es una copia de Entreno')
  await db.transaction('rw', [db.exercises, db.routines, db.workouts, db.bodyweight], async () => {
    await Promise.all([db.exercises.clear(), db.routines.clear(), db.workouts.clear(), db.bodyweight.clear()])
    await db.exercises.bulkAdd(data.exercises)
    await db.routines.bulkAdd(data.routines)
    await db.workouts.bulkAdd(data.workouts)
    await db.bodyweight.bulkAdd(data.bodyweight)
  })
  localStorage.setItem('lastBackup', String(Date.now()))
}
