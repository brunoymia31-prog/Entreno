import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { db, MEALS, recipePer100, scale, type Food, type Recipe } from '../db'
import { offByBarcode, offSearch, STORES, type StoreId } from '../off'
import { Button, Card, Empty, Header, inputCls, Segmented, Sheet } from '../components/ui'
import { QuantitySheet, type Portionable } from '../components/QuantitySheet'
import { Scanner } from '../components/Scanner'
import { dkey, parseNum, r0, goBack } from '../util'

type Tab = 'recientes' | 'mios' | 'recetas' | 'internet'
type Sel = { kind: 'food'; food: Omit<Food, 'id'> & { id?: number } } | { kind: 'recipe'; recipe: Recipe }

export const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export default function AddFood() {
  const nav = useNavigate()
  const [params] = useSearchParams()
  const date = params.get('d') || dkey()
  const meal = Number(params.get('m') ?? 0)

  const [q, setQ] = useState('')
  const [tab, setTab] = useState<Tab>('recientes')
  const [sel, setSel] = useState<Sel | null>(null)
  const [scan, setScan] = useState(false)
  const [quick, setQuick] = useState(false)
  const [msg, setMsg] = useState('')
  const [net, setNet] = useState<{ loading: boolean; results: Omit<Food, 'id'>[]; error: string; searched: string }>({ loading: false, results: [], error: '', searched: '' })
  const abort = useRef<AbortController | null>(null)
  const [store, setStoreState] = useState<StoreId | null>(() => (localStorage.getItem('nutricion.store') as StoreId) || null)
  const setStore = (s: StoreId | null) => { setStoreState(s); if (s) localStorage.setItem('nutricion.store', s); else localStorage.removeItem('nutricion.store') }

  const foods = useLiveQuery(() => db.foods.toArray(), []) ?? []
  const recipes = useLiveQuery(() => db.recipes.toArray(), []) ?? []

  const list = useMemo(() => {
    const nq = norm(q.trim())
    const match = (f: { name: string; brand?: string }) => !nq || nq.split(/\s+/).every((w) => norm(`${f.name} ${f.brand ?? ''}`).includes(w))
    if (tab === 'recientes' && !nq) return foods.filter((f) => f.lastUsed).sort((a, b) => b.lastUsed! - a.lastUsed!).slice(0, 40)
    if (tab === 'recetas') return []
    const starts = (f: Food) => (nq && norm(f.name).startsWith(nq) ? 1 : 0)
    return foods.filter(match).sort((a, b) => starts(b) - starts(a) || (b.uses ?? 0) - (a.uses ?? 0) || a.name.localeCompare(b.name))
  }, [foods, q, tab])
  const recipeList = useMemo(() => recipes.filter((r) => !q.trim() || norm(r.name).includes(norm(q.trim()))).sort((a, b) => (b.lastUsed ?? 0) - (a.lastUsed ?? 0)), [recipes, q])

  async function searchNet(st: StoreId | null = store) {
    const term = q.trim()
    if (term.length < 2) return
    abort.current?.abort()
    const ctrl = new AbortController(); abort.current = ctrl
    setNet({ loading: true, results: [], error: '', searched: term })
    try {
      setNet({ loading: false, results: await offSearch(term, st, ctrl.signal), error: '', searched: term })
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setNet({ loading: false, results: [], error: navigator.onLine ? 'No se pudo buscar. Prueba de nuevo en un momento.' : 'Sin conexión: la búsqueda por internet necesita datos.', searched: term })
    }
  }

  const onScan = useCallback(async (code: string) => {
    setScan(false)
    setMsg('Buscando producto…')
    const local = await db.foods.where('barcode').equals(code).first()
    if (local) { setMsg(''); setSel({ kind: 'food', food: local }); return }
    try {
      const f = await offByBarcode(code)
      if (f) { setMsg(''); setSel({ kind: 'food', food: f }); return }
      setMsg('')
      if (confirm('Este producto no está en Open Food Facts. ¿Quieres crearlo con los datos de la etiqueta?')) nav(`/alimentos/nuevo?barcode=${code}`)
    } catch {
      setMsg(navigator.onLine ? 'No se pudo consultar el producto. Prueba otra vez.' : 'Sin conexión: el escáner necesita datos para buscar productos nuevos.')
    }
  }, [nav])

  async function confirm_(grams: number, m: number) {
    if (!sel) return
    const now = Date.now()
    if (sel.kind === 'food') {
      let food = sel.food
      if (food.id == null) {
        // producto de internet: lo guardamos en "Mis alimentos" (sin duplicar por código de barras)
        const existing = food.barcode ? await db.foods.where('barcode').equals(food.barcode).first() : undefined
        food = existing ?? { ...food, id: await db.foods.add(food as Food) }
      }
      const n = scale(food, grams)
      await db.entries.add({ ...n, date, meal: m, name: food.brand ? `${food.name} (${food.brand})` : food.name, grams, foodId: food.id, createdAt: now })
      await db.foods.update(food.id!, { lastUsed: now, uses: (food.uses ?? 0) + 1 })
    } else {
      const per = recipePer100(sel.recipe, foods)
      await db.entries.add({ ...scale(per, grams), date, meal: m, name: sel.recipe.name, grams, recipeId: sel.recipe.id, createdAt: now })
      await db.recipes.update(sel.recipe.id!, { lastUsed: now, uses: (sel.recipe.uses ?? 0) + 1 })
    }
    goBack(nav, `/?d=${date}`)
  }

  const portion: Portionable | null = !sel ? null : sel.kind === 'food'
    ? { name: sel.food.name, brand: sel.food.brand, per100: sel.food, serving: sel.food.serving }
    : (() => {
      const per = recipePer100(sel.recipe, foods)
      return { name: sel.recipe.name, per100: per, serving: { name: 'Ración', grams: Math.round(per.totalGrams / (sel.recipe.servings || 1)) } }
    })()

  return (
    <>
      <Header title={`Añadir a ${MEALS[meal]}`} back />
      <div className="p-4 space-y-3">
        <div className="flex gap-2">
          <input className={inputCls + ' flex-1'} placeholder="Buscar alimento…" value={q} type="search"
            onChange={(e) => { setQ(e.target.value); if (tab === 'recientes' && e.target.value) setTab('mios') }}
            onKeyDown={(e) => { if (e.key === 'Enter' && tab === 'internet') searchNet() }} enterKeyHint="search" />
          <button className="rounded-xl bg-zinc-800 px-3" onClick={() => setScan(true)} aria-label="Escanear código de barras">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 8v8M10 8v8M13 8v8M17 8v8" /></svg>
          </button>
        </div>
        <Segmented value={tab} onChange={setTab} options={[['recientes', 'Recientes'], ['mios', 'Alimentos'], ['recetas', 'Recetas'], ['internet', 'Internet']] as const} />
        {msg && <p className="text-sm text-amber-300">{msg}</p>}

        {tab === 'internet' && (
          <>
            <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4">
              {[[null, 'Todos'] as const, ...STORES.map((s) => [s.id, s.label] as const)].map(([id, l]) => (
                <button key={l} onClick={() => { setStore(id); if (net.searched && q.trim().length >= 2) searchNet(id) }}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-sm ${store === id ? 'bg-orange-400 text-zinc-950 font-semibold' : 'bg-zinc-800 text-zinc-300'}`}>{l}</button>
              ))}
            </div>
            <Button variant="soft" className="w-full" disabled={q.trim().length < 2 || net.loading} onClick={() => searchNet()}>
              {net.loading ? 'Buscando…' : q.trim().length < 2 ? 'Escribe qué buscar' : `Buscar «${q.trim()}»${store ? ` en ${STORES.find((x) => x.id === store)!.label}` : ' en Open Food Facts'}`}
            </Button>
            {net.error && <p className="text-sm text-amber-300">{net.error}</p>}
            {!net.loading && net.searched && !net.error && net.results.length === 0 && <Empty>Sin resultados{store ? ' en este súper' : ''}. Prueba con otras palabras{store ? ', mira en «Todos»' : ''} o escanea el código de barras.</Empty>}
            <FoodList foods={net.results} onPick={(f) => setSel({ kind: 'food', food: f })} />
          </>
        )}

        {tab === 'recetas' && (recipeList.length === 0
          ? <Empty>Aún no tienes recetas. Créalas en la pestaña Alimentos → Recetas.</Empty>
          : (
            <Card className="p-0 overflow-hidden">
              <ul className="divide-y divide-zinc-800/80">
                {recipeList.map((r) => {
                  const per = recipePer100(r, foods)
                  return (
                    <li key={r.id} className="px-4 py-3 active:bg-zinc-800" onClick={() => setSel({ kind: 'recipe', recipe: r })}>
                      <p className="text-sm">{r.name}</p>
                      <p className="text-xs text-zinc-500">{r0(per.kcal * per.totalGrams / 100 / (r.servings || 1))} kcal por ración · {r.servings} raciones</p>
                    </li>
                  )
                })}
              </ul>
            </Card>
          ))}

        {(tab === 'recientes' || tab === 'mios') && (
          <>
            {tab === 'recientes' && list.length === 0 && <Empty>Aquí aparecerán los alimentos que vayas usando. Busca uno arriba, mira la pestaña Alimentos o escanea un código de barras.</Empty>}
            {tab === 'mios' && q.trim() && list.length === 0 && (
              <Card onClick={() => { setTab('internet'); setTimeout(() => searchNet(), 0) }}><p className="text-sm text-zinc-300">No está en tus alimentos. <span className="text-orange-400">Buscar «{q.trim()}» en internet →</span></p></Card>
            )}
            <FoodList foods={list} onPick={(f) => setSel({ kind: 'food', food: f })} />
          </>
        )}

        <div className="grid grid-cols-2 gap-2 pt-2">
          <Button variant="soft" className="text-sm" onClick={() => setQuick(true)}>Añadir kcal rápidas</Button>
          <Button variant="soft" className="text-sm" onClick={() => nav('/alimentos/nuevo')}>Crear alimento</Button>
        </div>
      </div>

      {sel && portion && (
        <QuantitySheet key={sel.kind === 'food' ? `f${sel.food.id ?? sel.food.barcode ?? sel.food.name}` : `r${sel.recipe.id}`}
          item={portion} meal={meal} onClose={() => setSel(null)} onConfirm={confirm_} />
      )}
      {scan && <Scanner onResult={onScan} onClose={() => setScan(false)} />}
      <QuickAdd open={quick} onClose={() => setQuick(false)} date={date} meal={meal} onDone={() => goBack(nav, `/?d=${date}`)} />
    </>
  )
}

export function FoodList({ foods, onPick }: { foods: (Omit<Food, 'id'> & { id?: number })[]; onPick: (f: Omit<Food, 'id'> & { id?: number }) => void }) {
  if (!foods.length) return null
  return (
    <Card className="p-0 overflow-hidden">
      <ul className="divide-y divide-zinc-800/80">
        {foods.slice(0, 100).map((f, i) => (
          <li key={f.id ?? `${f.barcode}-${i}`} className="flex items-center px-4 py-3 active:bg-zinc-800" onClick={() => onPick(f)}>
            <div className="flex-1 min-w-0">
              <p className="text-sm truncate">{f.name}</p>
              <p className="text-xs text-zinc-500 truncate">{f.brand ? `${f.brand} · ` : ''}P {r0(f.p)} · H {r0(f.c)} · G {r0(f.f)} /100 g</p>
            </div>
            <span className="text-sm tabular-nums text-zinc-400 ml-2">{r0(f.kcal)} kcal</span>
          </li>
        ))}
      </ul>
    </Card>
  )
}

function QuickAdd({ open, onClose, date, meal, onDone }: { open: boolean; onClose: () => void; date: string; meal: number; onDone: () => void }) {
  const [v, setV] = useState({ name: '', kcal: '', p: '', c: '', f: '' })
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value })
  const kcal = parseNum(v.kcal)
  async function save() {
    if (!kcal) return
    await db.entries.add({ date, meal, name: v.name.trim() || 'Kcal rápidas', grams: 100, kcal, p: parseNum(v.p) ?? 0, c: parseNum(v.c) ?? 0, f: parseNum(v.f) ?? 0, createdAt: Date.now() })
    onDone()
  }
  return (
    <Sheet open={open} onClose={onClose} title="Añadir kcal rápidas">
      <div className="space-y-3">
        <p className="text-sm text-zinc-400">Para cuando comes fuera y solo sabes los valores aproximados.</p>
        <input className={inputCls} placeholder="Descripción (p. ej. Menú del día)" value={v.name} onChange={set('name')} />
        <div className="grid grid-cols-4 gap-2">
          <input inputMode="decimal" className={inputCls + ' text-center'} placeholder="kcal" value={v.kcal} onChange={set('kcal')} />
          <input inputMode="decimal" className={inputCls + ' text-center'} placeholder="Prot." value={v.p} onChange={set('p')} />
          <input inputMode="decimal" className={inputCls + ' text-center'} placeholder="Hidr." value={v.c} onChange={set('c')} />
          <input inputMode="decimal" className={inputCls + ' text-center'} placeholder="Grasa" value={v.f} onChange={set('f')} />
        </div>
        <Button className="w-full" disabled={!kcal} onClick={save}>Añadir</Button>
      </div>
    </Sheet>
  )
}
