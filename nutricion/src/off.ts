import type { Food } from './db'

// Open Food Facts: base de datos abierta de productos (muchos de supermercados españoles)
const FIELDS = 'code,product_name,product_name_es,brands,stores,nutriments,serving_quantity,serving_size'

interface OffProduct {
  code?: string
  product_name?: string
  product_name_es?: string
  brands?: string
  stores?: string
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

/** Supermercados: etiqueta de tienda en Open Food Facts + marcas propias */
export const STORES = [
  { id: 'mercadona', label: 'Mercadona', store: 'mercadona', brands: ['hacendado', 'mercadona'] },
  { id: 'dia', label: 'Dia', store: 'dia', brands: ['dia'] },
  { id: 'consum', label: 'Consum', store: 'consum', brands: ['consum'] },
  { id: 'eci', label: 'El Corte Inglés', store: 'el-corte-ingles', brands: ['el-corte-ingles'] },
] as const
export type StoreId = (typeof STORES)[number]['id']

async function searchOnce(q: string, tag: { type: 'stores' | 'brands'; value: string } | null, signal?: AbortSignal) {
  // El subdominio "es" prioriza productos vendidos en España
  let url = `https://es.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=40&lc=es&fields=${FIELDS}`
  if (tag) url += `&tagtype_0=${tag.type}&tag_contains_0=contains&tag_0=${encodeURIComponent(tag.value)}`
  const r = await fetch(url, { signal })
  if (!r.ok) throw new Error('No se pudo consultar Open Food Facts')
  const j = await r.json()
  return (j.products ?? []) as OffProduct[]
}

export async function offSearch(q: string, storeId?: StoreId | null, signal?: AbortSignal): Promise<Omit<Food, 'id'>[]> {
  const st = STORES.find((s) => s.id === storeId)
  const lists = st
    ? await Promise.allSettled([
      searchOnce(q, { type: 'stores', value: st.store }, signal),
      ...st.brands.map((b) => searchOnce(q, { type: 'brands', value: b }, signal)),
    ])
    : await Promise.allSettled([searchOnce(q, null, signal)])
  const ok = lists.filter((x) => x.status === 'fulfilled').map((x) => (x as PromiseFulfilledResult<OffProduct[]>).value)
  if (!ok.length) throw (lists[0] as PromiseRejectedResult).reason
  const seen = new Set<string>()
  const out: Omit<Food, 'id'>[] = []
  for (const p of ok.flat()) {
    const key = p.code || `${p.product_name}|${p.brands}`
    if (seen.has(key)) continue
    seen.add(key)
    const f = offToFood(p)
    if (f) out.push(f)
  }
  return out
}
