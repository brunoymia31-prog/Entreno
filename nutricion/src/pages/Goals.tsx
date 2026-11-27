import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { db, setSetting } from '../db'
import { ACTIVITY, bmr, computeTargets, tdee, useProfile, useTargets, type Profile, type Targets } from '../goals'
import { Button, Card, Header, inputCls, Segmented } from '../components/ui'
import { dkey, fmtDate, fromKey, parseNum, r0 } from '../util'

export default function Goals() {
  return (
    <>
      <Header title="Objetivos" />
      <div className="p-4 space-y-4 pb-28">
        <TargetsCard />
        <Calculator />
        <Motivation />
      </div>
    </>
  )
}

const TFIELDS = [['kcal', 'Calorías', 'kcal'], ['p', 'Proteína', 'g'], ['c', 'Hidratos', 'g'], ['f', 'Grasa', 'g'], ['fiber', 'Fibra', 'g'], ['water', 'Agua', 'ml']] as const

function TargetsCard() {
  const t = useTargets()
  const [v, setV] = useState<Record<string, string>>({})
  const [saved, setSaved] = useState(false)
  useEffect(() => { setV(Object.fromEntries(TFIELDS.map(([k]) => [k, String(t[k])]))) }, [t.kcal, t.p, t.c, t.f, t.fiber, t.water]) // eslint-disable-line react-hooks/exhaustive-deps
  const macroKcal = (parseNum(v.p ?? '') ?? 0) * 4 + (parseNum(v.c ?? '') ?? 0) * 4 + (parseNum(v.f ?? '') ?? 0) * 9
  async function save() {
    const out = { ...t }
    for (const [k] of TFIELDS) out[k] = parseNum(v[k] ?? '') ?? t[k]
    await setSetting('targets', out)
    setSaved(true); setTimeout(() => setSaved(false), 1500)
  }
  return (
    <Card className="space-y-2">
      <p className="font-semibold">Objetivos diarios</p>
      {TFIELDS.map(([k, l, u]) => (
        <label key={k} className="flex items-center gap-3">
          <span className="flex-1 text-sm text-zinc-300">{l}</span>
          <input inputMode="decimal" className={inputCls + ' w-28 text-right py-2'} value={v[k] ?? ''} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
          <span className="text-xs text-zinc-500 w-8">{u}</span>
        </label>
      ))}
      <p className={`text-xs ${Math.abs(macroKcal - (parseNum(v.kcal ?? '') ?? 0)) > 100 ? 'text-amber-300' : 'text-zinc-500'}`}>Los macros suman {r0(macroKcal)} kcal.</p>
      <Button className="w-full" onClick={save}>{saved ? 'Guardado ✔' : 'Guardar objetivos'}</Button>
    </Card>
  )
}

function Calculator() {
  const saved = useProfile()
  const t = useTargets()
  const [p, setP] = useState<Profile>(saved)
  const [open, setOpen] = useState(false)
  useEffect(() => { setP(saved) }, [JSON.stringify(saved)]) // eslint-disable-line react-hooks/exhaustive-deps
  const n = (k: keyof Profile) => (e: React.ChangeEvent<HTMLInputElement>) => setP({ ...p, [k]: parseNum(e.target.value) ?? 0 })
  const res: Targets = computeTargets(p, t)
  const valid = p.age > 0 && p.height > 0 && p.weight > 0

  async function apply() {
    await setSetting('profile', p)
    await setSetting('targets', res)
    setOpen(false)
  }

  if (!open) return <Button variant="soft" className="w-full" onClick={() => setOpen(true)}>Calcular mis objetivos</Button>
  return (
    <Card className="space-y-3">
      <p className="font-semibold">Calculadora</p>
      <Segmented value={p.sex} onChange={(sex) => setP({ ...p, sex })} options={[['h', 'Hombre'], ['m', 'Mujer']] as const} />
      <div className="grid grid-cols-3 gap-2">
        <label className="text-xs text-zinc-400">Edad<input inputMode="numeric" className={inputCls + ' mt-1 text-center'} value={p.age || ''} onChange={n('age')} /></label>
        <label className="text-xs text-zinc-400">Altura (cm)<input inputMode="numeric" className={inputCls + ' mt-1 text-center'} value={p.height || ''} onChange={n('height')} /></label>
        <label className="text-xs text-zinc-400">Peso (kg)<input inputMode="decimal" className={inputCls + ' mt-1 text-center'} value={p.weight || ''} onChange={n('weight')} /></label>
      </div>
      <label className="text-xs text-zinc-400 block">Actividad
        <select className={inputCls + ' mt-1'} value={p.activity} onChange={(e) => setP({ ...p, activity: Number(e.target.value) })}>
          {ACTIVITY.map(([f, l]) => <option key={f} value={f}>{l}</option>)}
        </select>
      </label>
      <Segmented value={p.goal} onChange={(goal) => setP({ ...p, goal })} options={[['perder', 'Perder grasa'], ['mantener', 'Mantener'], ['ganar', 'Ganar músculo']] as const} />
      {p.goal !== 'mantener' && (
        <label className="text-xs text-zinc-400 block">Ritmo (kg por semana)
          <select className={inputCls + ' mt-1'} value={p.rate} onChange={(e) => setP({ ...p, rate: Number(e.target.value) })}>
            {(p.goal === 'perder' ? [0.25, 0.4, 0.5, 0.75] : [0.1, 0.2, 0.25, 0.4]).map((r) => <option key={r} value={r}>{r.toLocaleString('es-ES')} kg/semana</option>)}
          </select>
        </label>
      )}
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs text-zinc-400">Proteína (g por kg)<input inputMode="decimal" className={inputCls + ' mt-1 text-center'} value={p.proteinPerKg || ''} onChange={n('proteinPerKg')} /></label>
        <label className="text-xs text-zinc-400">Grasa (g por kg)<input inputMode="decimal" className={inputCls + ' mt-1 text-center'} value={p.fatPerKg || ''} onChange={n('fatPerKg')} /></label>
      </div>
      {valid && (
        <div className="rounded-xl bg-zinc-800/70 p-3 text-sm space-y-1">
          <p className="text-zinc-400">Metabolismo basal {r0(bmr(p))} kcal · Gasto diario {r0(tdee(p))} kcal</p>
          <p className="font-semibold text-base">{r0(res.kcal)} kcal · P {res.p} g · H {res.c} g · G {res.f} g</p>
          <p className="text-xs text-zinc-500">Fórmula de Mifflin-St Jeor. Es un punto de partida: revisa la tendencia de peso tras 2–3 semanas.</p>
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button>
        <Button disabled={!valid} onClick={apply}>Aplicar</Button>
      </div>
    </Card>
  )
}

function Motivation() {
  const motto = (useLiveQuery(() => db.settings.get('motto'), [])?.value as string) ?? ''
  const goals = useLiveQuery(() => db.goals.orderBy('createdAt').toArray(), []) ?? []
  const [m, setM] = useState<string | null>(null)
  const [g, setG] = useState({ title: '', why: '', deadline: '' })
  const today = dkey()

  async function addGoal() {
    if (!g.title.trim()) return
    await db.goals.add({ title: g.title.trim(), why: g.why.trim() || undefined, deadline: g.deadline || undefined, createdAt: Date.now() })
    setG({ title: '', why: '', deadline: '' })
  }

  return (
    <>
      <Card className="space-y-2">
        <p className="font-semibold">Tu frase</p>
        <p className="text-xs text-zinc-500">Aparece arriba en el diario cada día.</p>
        <div className="flex gap-2">
          <input className={inputCls + ' flex-1'} placeholder="p. ej. Constancia antes que perfección" value={m ?? motto} onChange={(e) => setM(e.target.value)} />
          {m != null && m !== motto && <Button className="py-2" onClick={async () => { await setSetting('motto', m.trim()); setM(null) }}>OK</Button>}
        </div>
      </Card>
      <Card className="space-y-3">
        <p className="font-semibold">Metas</p>
        {goals.length > 0 && (
          <ul className="space-y-2">
            {goals.map((x) => {
              const left = x.deadline ? Math.round((fromKey(x.deadline).getTime() - fromKey(today).getTime()) / 86400000) : null
              return (
                <li key={x.id} className="flex gap-3 items-start">
                  <button onClick={() => db.goals.update(x.id!, { done: !x.done })} className={`mt-0.5 w-6 h-6 shrink-0 rounded-lg border flex items-center justify-center text-sm ${x.done ? 'bg-orange-400 border-orange-400 text-zinc-950' : 'border-zinc-600'}`}>{x.done && '✓'}</button>
                  <div className="flex-1 min-w-0">
                    <p className={x.done ? 'line-through text-zinc-500' : ''}>{x.title}</p>
                    {x.why && <p className="text-sm text-zinc-400">Por qué: {x.why}</p>}
                    {x.deadline && <p className={`text-xs ${!x.done && left != null && left < 0 ? 'text-amber-300' : 'text-zinc-500'}`}>{fmtDate(fromKey(x.deadline), { day: 'numeric', month: 'long', year: 'numeric' })}{!x.done && left != null && (left >= 0 ? ` · faltan ${left} días` : ` · pasada hace ${-left} días`)}</p>}
                  </div>
                  <button className="text-zinc-500 px-1" aria-label="Borrar" onClick={() => confirm('¿Borrar esta meta?') && db.goals.delete(x.id!)}>✕</button>
                </li>
              )
            })}
          </ul>
        )}
        <div className="space-y-2 pt-1">
          <input className={inputCls} placeholder="Meta (p. ej. Bajar a 75 kg)" value={g.title} onChange={(e) => setG({ ...g, title: e.target.value })} />
          <input className={inputCls} placeholder="¿Por qué es importante para ti?" value={g.why} onChange={(e) => setG({ ...g, why: e.target.value })} />
          <div className="flex gap-2">
            <input type="date" className={inputCls + ' flex-1'} value={g.deadline} onChange={(e) => setG({ ...g, deadline: e.target.value })} />
            <Button className="py-2" disabled={!g.title.trim()} onClick={addGoal}>Añadir</Button>
          </div>
        </div>
      </Card>
    </>
  )
}
