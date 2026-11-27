import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'

export interface Targets { kcal: number; p: number; c: number; f: number; fiber: number; water: number }
export interface Profile {
  sex: 'h' | 'm'
  age: number
  height: number
  weight: number
  activity: number // factor
  goal: 'perder' | 'mantener' | 'ganar'
  rate: number // kg por semana
  proteinPerKg: number
  fatPerKg: number
}

export const DEFAULT_TARGETS: Targets = { kcal: 2200, p: 150, c: 230, f: 70, fiber: 30, water: 2500 }
export const DEFAULT_PROFILE: Profile = { sex: 'h', age: 35, height: 175, weight: 78, activity: 1.55, goal: 'mantener', rate: 0.4, proteinPerKg: 2, fatPerKg: 0.9 }

export const ACTIVITY = [
  [1.2, 'Sedentario (poco o nada de ejercicio)'],
  [1.375, 'Ligero (1–3 días/semana)'],
  [1.55, 'Moderado (3–5 días/semana)'],
  [1.725, 'Alto (6–7 días/semana)'],
  [1.9, 'Muy alto (trabajo físico + entreno)'],
] as const

/** Metabolismo basal (Mifflin-St Jeor) */
export const bmr = (p: Profile) => 10 * p.weight + 6.25 * p.height - 5 * p.age + (p.sex === 'h' ? 5 : -161)
export const tdee = (p: Profile) => bmr(p) * p.activity

/** Calcula objetivos a partir del perfil: 1 kg de grasa ≈ 7700 kcal */
export function computeTargets(p: Profile, prev: Targets): Targets {
  const adj = p.goal === 'mantener' ? 0 : (p.rate * 7700) / 7 * (p.goal === 'perder' ? -1 : 1)
  const kcal = Math.round((tdee(p) + adj) / 10) * 10
  const prot = Math.round(p.proteinPerKg * p.weight)
  const fat = Math.round(p.fatPerKg * p.weight)
  const carbs = Math.max(0, Math.round((kcal - prot * 4 - fat * 9) / 4))
  return { ...prev, kcal, p: prot, f: fat, c: carbs }
}

export function useTargets(): Targets {
  const s = useLiveQuery(() => db.settings.get('targets'), [])
  return { ...DEFAULT_TARGETS, ...((s?.value as Partial<Targets>) ?? {}) }
}
export function useProfile(): Profile {
  const s = useLiveQuery(() => db.settings.get('profile'), [])
  return { ...DEFAULT_PROFILE, ...((s?.value as Partial<Profile>) ?? {}) }
}
