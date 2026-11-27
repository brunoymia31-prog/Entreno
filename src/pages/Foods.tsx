import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { db, recipePer100, scale, sum, type Food, type Recipe } from '../db'
import { Button, Card, Empty, Header, inputCls, Segmented, Sheet } from '../components/ui'
import { FoodList, norm } from './AddFood'
import { fmtNum, parseNum, r0, goBack } from '../util'

export function FoodsPage() {
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const tab = (params.get('t') as 'alimentos' | 'recetas') || 'alimentos'
  const [q, setQ] = useState('')
  const foods = useLiveQuery(() => db.foods.toArray(), []) ?? []
  const recipes = useLiveQuery(() => db.recipes.orderBy('name').toArray(), []) ?? []

  const list = useMemo(() => {
    const nq = norm(q.trim())
    return foods.filter((f) => !nq || norm(`${f.name} ${f.brand ?? ''}`).includes(nq))
      .sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite) || (a.source === 'base' ? 1 : 0) - (b.source === 'base' ? 1 : 0) || a.name.localeCompare(b.name))
  }, [foods, q])

  return (
    <>
      <Header title="Alimentos" right={<button className="text-orange-400 text-sm font-medium px-2" onClick={() => nav(tab === 'recetas' ? '/recetas/nueva' : '/alimentos/nuevo')}>+ Nuevo</button>} />
      <div className="p-4 space-y-3">
        <Segmented value={tab} onChange={(t) => setParams({ t }, { replace: true })} options={[['alimentos', `Alimentos (${foods.length})`], ['recetas', `Recetas (${recipes.length})`]] as const} />
        {tab === 'alimentos' ? (
          <>
            <input className={inputCls} type="search" placeholder="Buscar…" value={q} onChange={(e) => setQ(e.target.value)} />
            <p className="text-xs text-zinc-500 px-1">Los productos que escaneas o buscas en internet se guardan aquí. Valores por 100 g.</p>
            <FoodList foods={list} onPick={(f) => nav(`/alimentos/${f.id}`)} />
          </>
        ) : recipes.length === 0 ? (
          <Empty>Guarda aquí tus platos habituales (tortilla, batido, lentejas…) con sus ingredientes y luego los apuntas en un toque.</Empty>
        ) : (
          <Card className="p-0 overflow-hidden">
            <ul className="divide-y divide-zinc-800/80">
              {recipes.map((r) => {
                const per = recipePer100(r, foods)
                const perServing = scale(per, per.totalGrams / (r.servings || 1))
                return (
                  <li key={r.id} className="px-4 py-3 active:bg-zinc-800" onClick={() => nav(`/recetas/${r.id}`)}>
                    <p className="text-sm">{r.name}</p>
                    <p className="text-xs text-zinc-500">Por ración: {r0(perServing.kcal)} kcal · P {r0(perServing.p)} · H {r0(perServing.c)} · G {r0(perServing.f)}</p>
                  </li>
                )
              })}
            </ul>
          </Card>
        )}
      </div>
    </>
  )
}

const FIELDS = [
  ['kcal', 'Calorías (kcal)'], ['p', 'Proteína (g)'], ['c', 'Hidratos (g)'], ['f', 'Grasa (g)'],
  ['fiber', 'Fibra (g)'], ['sugar', 'de los cuales azúcares (g)'], ['satfat', 'Grasa saturada (g)'], ['salt', 'Sal (g)'],
] as const

export function FoodEdit() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const nav = useNavigate()
  const isNew = id === 'nuevo'
  const [f, setF] = useState<Record<string, string>>({ barcode: params.get('barcode') ?? '' })
  const [loaded, setLoaded] = useState(isNew)

  useEffect(() => {
    if (isNew) return
    db.foods.get(Number(id)).then((x) => {
      if (!x) return
      const o: Record<string, string> = { name: x.name, brand: x.brand ?? '', barcode: x.barcode ?? '', srvName: x.serving?.name ?? '', srvGrams: x.serving ? String(x.serving.grams) : '' }
      for (const [k] of FIELDS) o[k] = x[k] != null ? fmtNum(x[k]!, 2) : ''
      setF(o); setLoaded(true)
    })
  }, [id, isNew])

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value })
  const macroKcal = (parseNum(f.p ?? '') ?? 0) * 4 + (parseNum(f.c ?? '') ?? 0) * 4 + (parseNum(f.f ?? '') ?? 0) * 9
  const valid = (f.name ?? '').trim() && parseNum(f.kcal ?? '') != null

  async function save() {
    const food: Partial<Food> = {
      name: f.name.trim(), brand: f.brand?.trim() || undefined, barcode: f.barcode?.trim() || undefined,
      serving: parseNum(f.srvGrams ?? '') ? { name: f.srvName?.trim() || 'Ración', grams: parseNum(f.srvGrams)! } : undefined,
    }
    for (const [k] of FIELDS) {
      const v = parseNum(f[k] ?? '')
      ;(food as Record<string, unknown>)[k] = v ?? (['kcal', 'p', 'c', 'f'].includes(k) ? 0 : undefined)
    }
    if (isNew) await db.foods.add({ ...food, source: 'custom' } as Food)
    else await db.foods.update(Number(id), food)
    goBack(nav, '/alimentos')
  }

  async function remove() {
    if (!confirm('¿Borrar este alimento? Lo que ya apuntaste en tu diario no cambia.')) return
    await db.foods.delete(Number(id))
    goBack(nav, '/alimentos')
  }

  if (!loaded) return <Header title="Cargando…" back />
  return (
    <>
      <Header title={isNew ? 'Nuevo alimento' : 'Editar alimento'} back />
      <div className="p-4 space-y-3 pb-28">
        <input className={inputCls} placeholder="Nombre" value={f.name ?? ''} onChange={set('name')} />
        <div className="grid grid-cols-2 gap-2">
          <input className={inputCls} placeholder="Marca (opcional)" value={f.brand ?? ''} onChange={set('brand')} />
          <input className={inputCls} inputMode="numeric" placeholder="Código de barras" value={f.barcode ?? ''} onChange={set('barcode')} />
        </div>
        <Card className="space-y-2">
          <p className="font-semibold text-sm">Valores por 100 g (como en la etiqueta)</p>
          {FIELDS.map(([k, l]) => (
            <label key={k} className="flex items-center gap-3">
              <span className={`flex-1 text-sm ${['sugar', 'satfat'].includes(k) ? 'pl-3 text-zinc-400' : 'text-zinc-300'}`}>{l}</span>
              <input inputMode="decimal" className={inputCls + ' w-28 text-right py-2'} value={f[k] ?? ''} onChange={set(k)} />
            </label>
          ))}
          {macroKcal > 0 && <p className="text-xs text-zinc-500">Según los macros saldrían ~{r0(macroKcal)} kcal.{!f.kcal && <button className="text-orange-400 ml-1" onClick={() => setF({ ...f, kcal: String(Math.round(macroKcal)) })}>Usar</button>}</p>}
        </Card>
        <Card className="space-y-2">
          <p className="font-semibold text-sm">Ración habitual (opcional)</p>
          <div className="flex gap-2">
            <input className={inputCls + ' flex-1'} placeholder="Nombre (p. ej. Unidad, Lata)" value={f.srvName ?? ''} onChange={set('srvName')} />
            <input inputMode="decimal" className={inputCls + ' w-24 text-center'} placeholder="gramos" value={f.srvGrams ?? ''} onChange={set('srvGrams')} />
          </div>
        </Card>
        <Button className="w-full" disabled={!valid} onClick={save}>Guardar</Button>
        {!isNew && <Button variant="danger" className="w-full" onClick={remove}>Borrar alimento</Button>}
      </div>
    </>
  )
}

export function RecipeEdit() {
  const { id } = useParams()
  const nav = useNavigate()
  const isNew = id === 'nueva'
  const foods = useLiveQuery(() => db.foods.toArray(), []) ?? []
  const [r, setR] = useState<Recipe>({ name: '', items: [], servings: 1 })
  const [cooked, setCooked] = useState('')
  const [picking, setPicking] = useState(false)
  const [q, setQ] = useState('')

  useEffect(() => {
    if (isNew) return
    db.recipes.get(Number(id)).then((x) => { if (x) { setR(x); setCooked(x.cookedGrams ? String(x.cookedGrams) : '') } })
  }, [id, isNew])

  const rawGrams = r.items.reduce((a, i) => a + i.grams, 0)
  const total = sum(r.items.map((i) => { const f = foods.find((x) => x.id === i.foodId); return f ? scale(f, i.grams) : {} }))
  const per = (n: number) => n / (r.servings || 1)
  const pickList = useMemo(() => {
    const nq = norm(q.trim())
    return foods.filter((f) => !nq || norm(`${f.name} ${f.brand ?? ''}`).includes(nq)).sort((a, b) => (b.uses ?? 0) - (a.uses ?? 0) || a.name.localeCompare(b.name))
  }, [foods, q])

  async function save() {
    const data = { ...r, name: r.name.trim(), cookedGrams: parseNum(cooked) || undefined }
    if (isNew) await db.recipes.add(data)
    else await db.recipes.put(data)
    goBack(nav, '/alimentos')
  }

  return (
    <>
      <Header title={isNew ? 'Nueva receta' : 'Editar receta'} back />
      <div className="p-4 space-y-3 pb-28">
        <input className={inputCls} placeholder="Nombre (p. ej. Tortilla de claras)" value={r.name} onChange={(e) => setR({ ...r, name: e.target.value })} />
        <Card className="p-0 overflow-hidden">
          <p className="font-semibold text-sm px-4 pt-3 pb-2">Ingredientes</p>
          <ul className="divide-y divide-zinc-800/80">
            {r.items.map((it, idx) => {
              const f = foods.find((x) => x.id === it.foodId)
              return (
                <li key={idx} className="flex items-center gap-2 px-4 py-2">
                  <span className="flex-1 text-sm truncate">{f?.name ?? '(alimento borrado)'}</span>
                  <input inputMode="decimal" className="w-20 rounded-lg bg-zinc-800 px-2 py-1.5 text-right" value={it.grams || ''}
                    onChange={(e) => setR({ ...r, items: r.items.map((x, j) => j === idx ? { ...x, grams: parseNum(e.target.value) ?? 0 } : x) })} />
                  <span className="text-xs text-zinc-500">g</span>
                  <button className="text-zinc-500 px-1" aria-label="Quitar" onClick={() => setR({ ...r, items: r.items.filter((_, j) => j !== idx) })}>✕</button>
                </li>
              )
            })}
          </ul>
          <button className="w-full py-3 text-sm text-orange-400 border-t border-zinc-800/80" onClick={() => setPicking(true)}>+ Añadir ingrediente</button>
        </Card>
        <Card className="space-y-2">
          <label className="flex items-center gap-3">
            <span className="flex-1 text-sm text-zinc-300">Raciones</span>
            <input inputMode="numeric" className={inputCls + ' w-24 text-center py-2'} value={r.servings || ''} onChange={(e) => setR({ ...r, servings: parseNum(e.target.value) ?? 0 })} />
          </label>
          <label className="flex items-center gap-3">
            <span className="flex-1 text-sm text-zinc-300">Peso total cocinado (g)<br /><span className="text-xs text-zinc-500">Opcional: si lo pesas ya hecho, podrás apuntar por gramos con exactitud. Ingredientes: {r0(rawGrams)} g.</span></span>
            <input inputMode="decimal" className={inputCls + ' w-24 text-center py-2'} placeholder={r0(rawGrams)} value={cooked} onChange={(e) => setCooked(e.target.value)} />
          </label>
        </Card>
        {r.items.length > 0 && (
          <Card className="text-sm space-y-1">
            <p className="font-semibold">Por ración ({r0((parseNum(cooked) || rawGrams) / (r.servings || 1))} g)</p>
            <p className="text-zinc-300">{r0(per(total.kcal))} kcal · Proteína {fmtNum(per(total.p))} g · Hidratos {fmtNum(per(total.c))} g · Grasa {fmtNum(per(total.f))} g</p>
            <p className="text-xs text-zinc-500">Total receta: {r0(total.kcal)} kcal</p>
          </Card>
        )}
        <Button className="w-full" disabled={!r.name.trim() || !r.items.length || !r.servings} onClick={save}>Guardar receta</Button>
        {!isNew && <Button variant="danger" className="w-full" onClick={async () => { if (confirm('¿Borrar esta receta?')) { await db.recipes.delete(Number(id)); goBack(nav, '/alimentos') } }}>Borrar receta</Button>}
      </div>
      <Sheet open={picking} onClose={() => setPicking(false)} title="Añadir ingrediente">
        <input className={inputCls + ' mb-3'} type="search" placeholder="Buscar…" value={q} onChange={(e) => setQ(e.target.value)} />
        <FoodList foods={pickList} onPick={(f) => { setR({ ...r, items: [...r.items, { foodId: f.id!, grams: f.serving?.grams ?? 100 }] }); setPicking(false); setQ('') }} />
        <p className="text-xs text-zinc-500 mt-3">¿No está? Escanéalo o búscalo en internet desde «Añadir» en el diario, o créalo en Alimentos, y luego vuelve aquí.</p>
      </Sheet>
    </>
  )
}
