import Dexie, { type EntityTable } from 'dexie'
import { BASE_FOODS } from './foods'

/** Valores nutricionales por 100 g (o 100 ml) */
export interface Nutrients {
  kcal: number
  p: number // proteína
  c: number // hidratos
  f: number // grasa
  fiber?: number
  sugar?: number
  satfat?: number
  salt?: number
}
export const NUTRIENT_KEYS = ['kcal', 'p', 'c', 'f', 'fiber', 'sugar', 'satfat', 'salt'] as const
export type NutrientKey = (typeof NUTRIENT_KEYS)[number]

export interface Food extends Nutrients {
  id?: number
  name: string
  brand?: string
  barcode?: string
  serving?: { name: string; grams: number }
  source: 'base' | 'off' | 'custom'
  favorite?: boolean
  lastUsed?: number
  uses?: number
}

export interface RecipeItem { foodId: number; grams: number }
export interface Recipe {
  id?: number
  name: string
  items: RecipeItem[]
  /** Peso total ya cocinado (opcional). Si no, se usa la suma de ingredientes. */
  cookedGrams?: number
  servings: number
  lastUsed?: number
  uses?: number
}

export const MEALS = ['Desayuno', 'Comida', 'Merienda', 'Cena', 'Snacks'] as const

export interface Entry extends Nutrients {
  id?: number
  date: string // YYYY-MM-DD
  meal: number
  name: string
  grams: number
  foodId?: number
  recipeId?: number
  createdAt: number
}

export interface Water { date: string; ml: number }
export interface Supplement { id?: number; name: string; dose?: string; active: boolean; order: number }
export interface SuppLog { date: string; suppId: number }
export interface BodyWeight { id?: number; date: number; weight: number }
export interface Goal { id?: number; title: string; why?: string; deadline?: string; done?: boolean; createdAt: number }
export interface Setting { key: string; value: unknown }

export const db = new Dexie('nutricion') as Dexie & {
  foods: EntityTable<Food, 'id'>
  recipes: EntityTable<Recipe, 'id'>
  entries: EntityTable<Entry, 'id'>
  water: EntityTable<Water, 'date'>
  supplements: EntityTable<Supplement, 'id'>
  supplog: Dexie.Table<SuppLog, [string, number]>
  bodyweight: EntityTable<BodyWeight, 'id'>
  goals: EntityTable<Goal, 'id'>
  settings: EntityTable<Setting, 'key'>
}

db.version(1).stores({
  foods: '++id, name, barcode, source, lastUsed',
  recipes: '++id, name, lastUsed',
  entries: '++id, date, meal, foodId, recipeId',
  water: 'date',
  supplements: '++id, order',
  supplog: '[date+suppId], date',
  bodyweight: '++id, date',
  goals: '++id, createdAt',
  settings: 'key',
})

db.on('populate', (tx) => {
  tx.table('foods').bulkAdd(BASE_FOODS.map((f) => ({ ...f, source: 'base' })))
})

export async function requestPersistence() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist()
  } catch { /* noop */ }
}

/** Escala unos valores por 100 g a una cantidad en gramos */
export function scale(n: Nutrients, grams: number): Nutrients {
  const k = grams / 100
  const out: Nutrients = { kcal: n.kcal * k, p: n.p * k, c: n.c * k, f: n.f * k }
  for (const key of ['fiber', 'sugar', 'satfat', 'salt'] as const) if (n[key] != null) out[key] = n[key]! * k
  return out
}

export function sum(list: Partial<Nutrients>[]): Required<Nutrients> {
  const t = { kcal: 0, p: 0, c: 0, f: 0, fiber: 0, sugar: 0, satfat: 0, salt: 0 }
  for (const n of list) for (const k of NUTRIENT_KEYS) t[k] += n[k] ?? 0
  return t
}

/** Valores por 100 g de una receta (sobre el peso cocinado si se indicó) */
export function recipePer100(r: Recipe, foods: Food[]): Nutrients & { totalGrams: number } {
  const parts = r.items.map((i) => {
    const f = foods.find((x) => x.id === i.foodId)
    return f ? scale(f, i.grams) : { kcal: 0, p: 0, c: 0, f: 0 }
  })
  const t = sum(parts)
  const raw = r.items.reduce((a, i) => a + i.grams, 0)
  const totalGrams = r.cookedGrams || raw || 1
  const per = scale(t, 100 * 100 / totalGrams) // t es el total; lo pasamos a 100 g
  return { ...per, totalGrams }
}

export async function getSetting<T>(key: string, def: T): Promise<T> {
  return ((await db.settings.get(key))?.value as T) ?? def
}
export const setSetting = (key: string, value: unknown) => db.settings.put({ key, value })

const TABLES = ['foods', 'recipes', 'entries', 'water', 'supplements', 'supplog', 'bodyweight', 'goals', 'settings'] as const

export async function exportAll() {
  const data: Record<string, unknown> = { app: 'nutricion', version: 1, exportedAt: new Date().toISOString() }
  for (const t of TABLES) data[t] = await db.table(t).toArray()
  return data
}

export async function importAll(data: Record<string, unknown>) {
  if (data?.app !== 'nutricion') throw new Error('El archivo no es una copia de Nutrición')
  await db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
    for (const t of TABLES) {
      await db.table(t).clear()
      await db.table(t).bulkAdd((data[t] as unknown[]) ?? [])
    }
  })
  localStorage.setItem('nutricion.lastBackup', String(Date.now()))
}
