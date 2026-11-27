import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { db, sum } from '../db'
import { useTargets } from '../goals'
import { BarChart } from '../components/BarChart'
import { LineChart } from '../components/LineChart'
import { Button, Card, Empty, Header, inputCls, MACRO_COLORS, Segmented } from '../components/ui'
import { addDays, dkey, fmtDate, fmtNum, fromKey, parseNum, r0 } from '../util'

const short = (x: number) => fmtDate(x, { day: 'numeric', month: 'short' })

export default function Progress() {
  const [tab, setTab] = useState<'dieta' | 'peso'>('dieta')
  return (
    <>
      <Header title="Progreso" />
      <div className="px-4 pt-3"><Segmented value={tab} onChange={setTab} options={[['dieta', 'Alimentación'], ['peso', 'Peso corporal']] as const} /></div>
      <div className="p-4 space-y-4">{tab === 'dieta' ? <Diet /> : <Weight />}</div>
    </>
  )
}

function Diet() {
  const [days, setDays] = useState(7)
  const targets = useTargets()
  const today = dkey()
  const from = addDays(today, -(days - 1))
  const entries = useLiveQuery(() => db.entries.where('date').between(from, today, true, true).toArray(), [from, today]) ?? []
  const water = useLiveQuery(() => db.water.where('date').between(from, today, true, true).toArray(), [from, today]) ?? []

  const perDay = useMemo(() => Array.from({ length: days }, (_, i) => {
    const d = addDays(from, i)
    return { d, ...sum(entries.filter((e) => e.date === d)) }
  }), [entries, days, from])
  const logged = perDay.filter((x) => x.kcal > 0)
  const avg = (k: 'kcal' | 'p' | 'c' | 'f' | 'fiber') => logged.length ? logged.reduce((a, x) => a + x[k], 0) / logged.length : 0
  const inRange = logged.filter((x) => Math.abs(x.kcal - targets.kcal) <= targets.kcal * 0.1).length
  const protOk = logged.filter((x) => x.p >= targets.p * 0.9).length
  const kc = { p: avg('p') * 4, c: avg('c') * 4, f: avg('f') * 9 }
  const kt = kc.p + kc.c + kc.f || 1
  const avgWater = water.length ? water.reduce((a, w) => a + w.ml, 0) / days : 0

  return (
    <>
      <Segmented value={days} onChange={setDays} options={[[7, '7 días'], [30, '30 días'], [90, '90 días']] as const} />
      {logged.length === 0 ? <Empty>Apunta tus comidas unos días y aquí verás medias, cumplimiento y tendencias.</Empty> : (
        <>
          <div className="grid grid-cols-2 gap-2">
            <Card className="p-3"><p className="text-xs text-zinc-400">Media diaria</p><p className="font-bold text-xl mt-1">{r0(avg('kcal'))} <span className="text-sm font-normal text-zinc-400">/ {r0(targets.kcal)} kcal</span></p></Card>
            <Card className="p-3"><p className="text-xs text-zinc-400">Días en objetivo (±10%)</p><p className="font-bold text-xl mt-1">{inRange} <span className="text-sm font-normal text-zinc-400">de {logged.length}</span></p></Card>
            <Card className="p-3"><p className="text-xs text-zinc-400">Proteína media</p><p className="font-bold text-xl mt-1">{r0(avg('p'))} <span className="text-sm font-normal text-zinc-400">/ {targets.p} g</span></p></Card>
            <Card className="p-3"><p className="text-xs text-zinc-400">Días con proteína ≥ 90%</p><p className="font-bold text-xl mt-1">{protOk} <span className="text-sm font-normal text-zinc-400">de {logged.length}</span></p></Card>
          </div>
          <Card>
            <p className="text-sm text-zinc-400 mb-1">Calorías por día <span className="text-zinc-500">(línea: objetivo)</span></p>
            <BarChart unit="kcal" goal={targets.kcal} data={perDay.map((x) => ({
              label: fmtDate(fromKey(x.d), days <= 7 ? { weekday: 'narrow' } : { day: 'numeric' }),
              tip: `${fmtDate(fromKey(x.d))} · P ${r0(x.p)} · H ${r0(x.c)} · G ${r0(x.f)}`, y: x.kcal,
            }))} />
          </Card>
          <Card className="space-y-3">
            <p className="font-semibold text-sm">Reparto medio de calorías</p>
            <div className="flex h-4 rounded-full overflow-hidden gap-0.5">
              <div style={{ width: `${(kc.p / kt) * 100}%`, background: MACRO_COLORS.p }} />
              <div style={{ width: `${(kc.c / kt) * 100}%`, background: MACRO_COLORS.c }} />
              <div style={{ width: `${(kc.f / kt) * 100}%`, background: MACRO_COLORS.f }} />
            </div>
            <div className="grid grid-cols-3 text-sm">
              {([['p', 'Proteína', avg('p'), targets.p], ['c', 'Hidratos', avg('c'), targets.c], ['f', 'Grasa', avg('f'), targets.f]] as const).map(([k, l, v, g]) => (
                <div key={k}>
                  <p className="flex items-center gap-1.5 text-zinc-300"><span className="w-2.5 h-2.5 rounded-full" style={{ background: MACRO_COLORS[k] }} />{l}</p>
                  <p className="font-semibold">{Math.round((kc[k] / kt) * 100)}% · {r0(v)} g</p>
                  <p className="text-xs text-zinc-500">objetivo {g} g</p>
                </div>
              ))}
            </div>
            <p className="text-xs text-zinc-500">Fibra media {fmtNum(avg('fiber'))} g (objetivo {targets.fiber} g) · Agua media {fmtNum(avgWater / 1000, 1)} L</p>
          </Card>
          <p className="text-xs text-zinc-500 px-1">Las medias solo cuentan los días con algo apuntado ({logged.length} de {days}).</p>
        </>
      )}
    </>
  )
}

function Weight() {
  const entries = useLiveQuery(() => db.bodyweight.orderBy('date').toArray(), []) ?? []
  const [val, setVal] = useState('')
  const [date, setDate] = useState(() => dkey())
  const since = addDays(dkey(), -27)
  const food = useLiveQuery(() => db.entries.where('date').aboveOrEqual(since).toArray(), [since]) ?? []

  async function add() {
    const w = parseNum(val)
    if (!w) return
    await db.bodyweight.add({ date: fromKey(date).getTime(), weight: w })
    setVal('')
  }

  const smooth = entries.map((e, i) => {
    const win = entries.slice(Math.max(0, i - 6), i + 1)
    const m = win.reduce((a, b) => a + b.weight, 0) / win.length
    return { x: e.date, y: m, label: `${short(e.date)} · ${fmtNum(e.weight)} kg (media ${fmtNum(m)})` }
  })

  // Tendencia: regresión lineal de los últimos 28 días (kg/semana)
  const recent = entries.filter((e) => e.date >= fromKey(since).getTime())
  let slope: number | null = null
  if (recent.length >= 4 && recent.at(-1)!.date - recent[0].date >= 10 * 86400000) {
    const xs = recent.map((e) => (e.date - recent[0].date) / 86400000), ys = recent.map((e) => e.weight)
    const mx = xs.reduce((a, b) => a + b, 0) / xs.length, my = ys.reduce((a, b) => a + b, 0) / ys.length
    const num = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0), den = xs.reduce((a, x) => a + (x - mx) ** 2, 0)
    slope = den ? (num / den) * 7 : null
  }
  // Gasto real estimado = ingesta media − cambio de peso × 7700 kcal/kg
  const days = new Set(food.map((e) => e.date))
  const intake = days.size ? food.reduce((a, e) => a + e.kcal, 0) / days.size : 0
  const realTdee = slope != null && days.size >= 14 ? intake - (slope * 7700) / 7 : null
  const last = entries.at(-1)

  return (
    <>
      <Card className="space-y-2">
        <p className="font-semibold">Registrar peso</p>
        <div className="flex gap-2">
          <input type="date" className={inputCls + ' flex-1'} value={date} onChange={(e) => setDate(e.target.value)} />
          <input inputMode="decimal" className={inputCls + ' w-24 text-center'} placeholder="kg" value={val} onChange={(e) => setVal(e.target.value)} />
        </div>
        <Button className="w-full" onClick={add} disabled={!parseNum(val)}>Guardar</Button>
        <p className="text-xs text-zinc-500">Pésate en ayunas, a la misma hora. Lo que cuenta es la media, no el día a día.</p>
      </Card>
      {last && (
        <div className="grid grid-cols-2 gap-2">
          <Card className="p-3"><p className="text-xs text-zinc-400">Media 7 registros</p><p className="font-bold text-lg mt-1">{fmtNum(smooth.at(-1)!.y)} kg</p></Card>
          <Card className="p-3"><p className="text-xs text-zinc-400">Tendencia (28 días)</p><p className="font-bold text-lg mt-1">{slope == null ? '—' : `${slope >= 0 ? '+' : ''}${fmtNum(slope, 2)} kg/sem`}</p></Card>
        </div>
      )}
      {realTdee != null && (
        <Card className="text-sm">
          <p className="font-semibold">Gasto real estimado: {r0(realTdee)} kcal/día</p>
          <p className="text-zinc-400 mt-1">Calculado con lo que has comido ({r0(intake)} kcal de media en {days.size} días) y cómo ha cambiado tu peso. Si se aleja mucho de tu objetivo, ajústalo en Objetivos.</p>
        </Card>
      )}
      {entries.length > 1 && <Card><p className="text-sm text-zinc-400 mb-1">Peso (media de 7 registros)</p><LineChart data={smooth} unit="kg" fmtX={short} /></Card>}
      {entries.length > 0 && (
        <Card>
          <ul className="divide-y divide-zinc-800 text-sm">
            {[...entries].reverse().slice(0, 30).map((e) => (
              <li key={e.id} className="flex items-center py-2">
                <span className="flex-1 text-zinc-300">{fmtDate(e.date)}</span>
                <span className="font-semibold mr-3">{fmtNum(e.weight)} kg</span>
                <button className="text-zinc-500 px-2" onClick={() => db.bodyweight.delete(e.id!)} aria-label="Borrar">✕</button>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  )
}
