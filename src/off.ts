import type { Food } from './db'

// Open Food Facts: base de datos abierta de productos (muchos de supermercados españoles)
const FIELDS = 'code,product_name,product_name_es,brands,nutriments,serving_quantity,serving_size'

interface OffProduct {
  code?: string
  product_name?: string
  product_name_es?: string
  brands?: string
  serving_quantity?: number | string
  serving_size?: string
  nutriments?: Record<string, number | string | undefined>
}

const num = (v: unknown) => {
  const n = typeof v === 'string' ? parseFloat(v) : (v as number)
  return Number.isFinite(n) ? n : undefined
}

export function offToFood(p: OffProduct): Omit<Food, 'id'> | null {
  const n = p.nutriments ?? {}
  let kcal = num(n['energy-kcal_100g'])
  if (kcal == null) { const kj = num(n['energy_100g']); if (kj != null) kcal = kj / 4.184 }
  const name = (p.product_name_es || p.product_name || '').trim()
  if (!name || kcal == null) return null
  const sq = num(p.serving_quantity)
  return {
    name,
    brand: p.brands?.split(',')[0]?.trim() || undefined,
    barcode: p.code,
    kcal: Math.round(kcal),
    p: num(n['proteins_100g']) ?? 0,
    c: num(n['carbohydrates_100g']) ?? 0,
    f: num(n['fat_100g']) ?? 0,
    fiber: num(n['fiber_100g']),
    sugar: num(n['sugars_100g']),
    satfat: num(n['saturated-fat_100g']),
    salt: num(n['salt_100g']),
    serving: sq && sq > 0 ? { name: p.serving_size ? `Ración (${p.serving_size})` : 'Ración', grams: sq } : undefined,
    source: 'off',
  }
}

export async function offByBarcode(code: string): Promise<Omit<Food, 'id'> | null> {
  const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=${FIELDS}`)
  if (r.status === 404) return null
  if (!r.ok) throw new Error('No se pudo consultar Open Food Facts')
  const j = await r.json()
  if (j.status !== 1 || !j.product) return null
  const f = offToFood({ ...j.product, code })
  return f
}

export async function offSearch(q: string, signal?: AbortSignal): Promise<Omit<Food, 'id'>[]> {
  // El subdominio "es" prioriza productos vendidos en España
  const url = `https://es.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=30&lc=es&fields=${FIELDS}`
  const r = await fetch(url, { signal })
  if (!r.ok) throw new Error('No se pudo consultar Open Food Facts')
  const j = await r.json()
  return ((j.products ?? []) as OffProduct[]).map(offToFood).filter((x): x is Omit<Food, 'id'> => !!x)
}
