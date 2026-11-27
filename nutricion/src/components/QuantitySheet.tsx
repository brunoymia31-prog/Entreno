import { useState } from 'react'
import { MEALS, scale, type Nutrients } from '../db'
import { parseNum, r0, fmtNum } from '../util'
import { Button, Sheet, inputCls, MACRO_COLORS } from './ui'

export interface Portionable {
  name: string
  brand?: string
  per100: Nutrients
  serving?: { name: string; grams: number }
}

/** Hoja para elegir cantidad (gramos o raciones) y comida */
export function QuantitySheet({ item, initialGrams, meal: initialMeal, confirmLabel = 'Añadir', onConfirm, onDelete, onClose }: {
  item: Portionable | null
  initialGrams?: number
  meal: number
  confirmLabel?: string
  onConfirm: (grams: number, meal: number) => void
  onDelete?: () => void
  onClose: () => void
}) {
  const srv = item?.serving
  const [mode, setMode] = useState<'g' | 'srv'>(srv && !initialGrams ? 'srv' : 'g')
  const [val, setVal] = useState(() => initialGrams ? fmtNum(initialGrams) : srv ? '1' : '100')
  const [meal, setMeal] = useState(initialMeal)
  if (!item) return null

  const n = parseNum(val) ?? 0
  const grams = mode === 'srv' && srv ? n * srv.grams : n
  const t = scale(item.per100, grams)

  function switchMode(m: 'g' | 'srv') {
    if (m === mode || !srv) return
    setVal(m === 'g' ? fmtNum(grams) : fmtNum(grams / srv.grams, 2))
    setMode(m)
  }

  return (
    <Sheet open onClose={onClose} title={item.name}>
      <div className="space-y-4">
        {item.brand && <p className="text-sm text-zinc-400 -mt-2">{item.brand}</p>}
        <div className="grid grid-cols-4 gap-2 text-center">
          <Stat label="kcal" value={r0(t.kcal)} />
          <Stat label="Proteína" value={fmtNum(t.p)} color={MACRO_COLORS.p} />
          <Stat label="Hidratos" value={fmtNum(t.c)} color={MACRO_COLORS.c} />
          <Stat label="Grasa" value={fmtNum(t.f)} color={MACRO_COLORS.f} />
        </div>

        <div className="flex gap-2">
          <input autoFocus inputMode="decimal" className={inputCls + ' text-center text-xl font-semibold flex-1'} value={val}
            onFocus={(e) => e.target.select()} onChange={(e) => setVal(e.target.value)} />
          {srv ? (
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-zinc-800 p-1 w-48 shrink-0">
              <button onClick={() => switchMode('g')} className={`rounded-lg text-sm ${mode === 'g' ? 'bg-zinc-600 font-semibold' : 'text-zinc-400'}`}>gramos</button>
              <button onClick={() => switchMode('srv')} className={`rounded-lg text-xs leading-tight px-1 ${mode === 'srv' ? 'bg-zinc-600 font-semibold' : 'text-zinc-400'}`}>{srv.name}</button>
            </div>
          ) : <span className="self-center text-zinc-400 w-16">gramos</span>}
        </div>
        {mode === 'srv' && srv && <p className="text-xs text-zinc-500 -mt-2">{fmtNum(grams)} g ({srv.name} = {fmtNum(srv.grams)} g)</p>}

        <div className="flex flex-wrap gap-2">
          {(mode === 'g' ? [25, 50, 100, 150, 200, 250] : [0.5, 1, 1.5, 2, 3]).map((q) => (
            <button key={q} onClick={() => setVal(fmtNum(q, 2))} className="rounded-full bg-zinc-800 px-3 py-1.5 text-sm text-zinc-300">{fmtNum(q, 2)}{mode === 'g' ? ' g' : ''}</button>
          ))}
        </div>

        <div>
          <p className="text-xs text-zinc-400 mb-1">Comida</p>
          <div className="flex flex-wrap gap-2">
            {MEALS.map((m, i) => (
              <button key={m} onClick={() => setMeal(i)} className={`rounded-full px-3 py-1.5 text-sm ${meal === i ? 'bg-zinc-100 text-zinc-950' : 'bg-zinc-800 text-zinc-400'}`}>{m}</button>
            ))}
          </div>
        </div>

        <p className="text-xs text-zinc-500">Por 100 g: {r0(item.per100.kcal)} kcal · P {fmtNum(item.per100.p)} · H {fmtNum(item.per100.c)} · G {fmtNum(item.per100.f)}
          {item.per100.fiber != null && ` · fibra ${fmtNum(item.per100.fiber)}`}</p>

        <Button className="w-full" disabled={grams <= 0} onClick={() => onConfirm(grams, meal)}>{confirmLabel}</Button>
        {onDelete && <Button variant="danger" className="w-full" onClick={onDelete}>Quitar del diario</Button>}
      </div>
    </Sheet>
  )
}

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="rounded-xl bg-zinc-800/70 py-2">
      <p className="text-lg font-bold tabular-nums">{value}</p>
      <p className="text-[11px] text-zinc-400 flex items-center justify-center gap-1">
        {color && <span className="inline-block w-2 h-2 rounded-full" style={{ background: color }} />}{label}
      </p>
    </div>
  )
}
