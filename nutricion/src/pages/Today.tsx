import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { db, MEALS, sum, type Entry } from '../db'
import { useTargets } from '../goals'
import { Button, Card, GearButton, Header, inputCls, MACRO_COLORS, MacroBar, Ring, Sheet } from '../components/ui'
import { QuantitySheet } from '../components/QuantitySheet'
import { addDays, dayLabel, dkey, fmtNum, r0 } from '../util'

export default function Today() {
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const date = params.get('d') || dkey()
  const setDate = (d: string) => setParams(d === dkey() ? {} : { d }, { replace: true })
  const targets = useTargets()

  const entries = useLiveQuery(() => db.entries.where('date').equals(date).sortBy('createdAt'), [date]) ?? []
  const yesterday = useLiveQuery(() => db.entries.where('date').equals(addDays(date, -1)).toArray(), [date]) ?? []
  const motto = useLiveQuery(() => db.settings.get('motto'), [])?.value as string | undefined
  const total = sum(entries)
  const [edit, setEdit] = useState<Entry | null>(null)

  const lastBackup = Number(localStorage.getItem('nutricion.lastBackup') || 0)
  const entryCount = useLiveQuery(() => db.entries.count(), []) ?? 0
  const needBackup = entryCount >= 15 && Date.now() - lastBackup > 7 * 86400000

  async function copyYesterday(meal: number) {
    const now = Date.now()
    await db.entries.bulkAdd(yesterday.filter((e) => e.meal === meal).map(({ id: _id, ...e }, i) => ({ ...e, date, createdAt: now + i })))
  }

  return (
    <>
      <Header title={
        <div className="flex items-center justify-center gap-1 -ml-2">
          <button className="p-2 text-zinc-400" onClick={() => setDate(addDays(date, -1))} aria-label="Día anterior">‹</button>
          <button className="min-w-28 text-center" onClick={() => setDate(dkey())}>{dayLabel(date)}</button>
          <button className="p-2 text-zinc-400" onClick={() => setDate(addDays(date, 1))} aria-label="Día siguiente">›</button>
        </div>
      } right={<GearButton onClick={() => nav('/ajustes')} />} />

      <div className="p-4 space-y-4">
        {motto && <p className="text-center text-sm italic text-zinc-400 px-4">“{motto}”</p>}

        {needBackup && (
          <Card className="border-amber-400/30" onClick={() => nav('/ajustes')}>
            <p className="text-sm"><span className="font-semibold text-amber-300">⚠ Copia de seguridad:</span> hace más de una semana que no guardas una. Toca para hacerla.</p>
          </Card>
        )}

        <Card className="flex items-center gap-4">
          <Ring value={total.kcal} goal={targets.kcal} />
          <div className="flex-1 space-y-2.5">
            <p className="text-xs text-zinc-400"><b className="text-zinc-100 text-sm">{r0(total.kcal)}</b> / {r0(targets.kcal)} kcal</p>
            <MacroBar label="Proteína" value={total.p} goal={targets.p} color={MACRO_COLORS.p} />
            <MacroBar label="Hidratos" value={total.c} goal={targets.c} color={MACRO_COLORS.c} />
            <MacroBar label="Grasa" value={total.f} goal={targets.f} color={MACRO_COLORS.f} />
          </div>
        </Card>
        <p className="text-xs text-zinc-500 -mt-2 px-1">Fibra {fmtNum(total.fiber)} / {targets.fiber} g · Azúcares {fmtNum(total.sugar)} g · Sal {fmtNum(total.salt)} g</p>

        {MEALS.map((m, i) => {
          const list = entries.filter((e) => e.meal === i)
          const t = sum(list)
          const canCopy = list.length === 0 && yesterday.some((e) => e.meal === i)
          return (
            <Card key={m} className="p-0 overflow-hidden">
              <div className="flex items-center px-4 pt-3 pb-2">
                <p className="font-semibold flex-1">{m}</p>
                {list.length > 0 && <p className="text-sm text-zinc-400 tabular-nums">{r0(t.kcal)} kcal · P {r0(t.p)}</p>}
              </div>
              {list.length > 0 && (
                <ul className="divide-y divide-zinc-800/80">
                  {list.map((e) => (
                    <li key={e.id} className="flex items-center px-4 py-2.5 active:bg-zinc-800" onClick={() => setEdit(e)}>
                      <div className="flex-1 min-w-0">
                        <p className="truncate text-sm">{e.name}</p>
                        <p className="text-xs text-zinc-500">{fmtNum(e.grams)} g · P {fmtNum(e.p)} · H {fmtNum(e.c)} · G {fmtNum(e.f)}</p>
                      </div>
                      <span className="text-sm tabular-nums text-zinc-300 ml-2">{r0(e.kcal)}</span>
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex border-t border-zinc-800/80">
                <button className="flex-1 py-2.5 text-sm text-orange-400 font-medium" onClick={() => nav(`/anadir?d=${date}&m=${i}`)}>+ Añadir</button>
                {canCopy && <button className="flex-1 py-2.5 text-sm text-zinc-400 border-l border-zinc-800/80" onClick={() => copyYesterday(i)}>Copiar de ayer</button>}
              </div>
            </Card>
          )
        })}

        <WaterCard date={date} goal={targets.water} />
        <SupplementsCard date={date} />
      </div>

      {edit && (
        <QuantitySheet key={edit.id}
          item={{ name: edit.name, per100: perHundred(edit) }}
          initialGrams={edit.grams} meal={edit.meal} confirmLabel="Guardar"
          onClose={() => setEdit(null)}
          onDelete={async () => { await db.entries.delete(edit.id!); setEdit(null) }}
          onConfirm={async (grams, meal) => {
            const k = grams / edit.grams
            await db.entries.update(edit.id!, {
              grams, meal, kcal: edit.kcal * k, p: edit.p * k, c: edit.c * k, f: edit.f * k,
              fiber: edit.fiber != null ? edit.fiber * k : undefined, sugar: edit.sugar != null ? edit.sugar * k : undefined,
              satfat: edit.satfat != null ? edit.satfat * k : undefined, salt: edit.salt != null ? edit.salt * k : undefined,
            })
            setEdit(null)
          }} />
      )}
    </>
  )
}

function perHundred(e: Entry) {
  const k = e.grams > 0 ? 100 / e.grams : 0
  return { kcal: e.kcal * k, p: e.p * k, c: e.c * k, f: e.f * k, fiber: e.fiber != null ? e.fiber * k : undefined }
}

function WaterCard({ date, goal }: { date: string; goal: number }) {
  const ml = useLiveQuery(() => db.water.get(date), [date])?.ml ?? 0
  const add = (d: number) => db.water.put({ date, ml: Math.max(0, ml + d) })
  const pct = Math.min(1, ml / (goal || 1))
  return (
    <Card>
      <div className="flex items-center mb-2">
        <p className="font-semibold flex-1">💧 Agua</p>
        <p className="text-sm tabular-nums text-zinc-400">{fmtNum(ml / 1000, 2)} / {fmtNum(goal / 1000, 1)} L</p>
      </div>
      <div className="h-2 rounded-full bg-zinc-800 overflow-hidden mb-3"><div className="h-2 rounded-full bg-sky-400" style={{ width: `${pct * 100}%` }} /></div>
      <div className="grid grid-cols-4 gap-2">
        <Button variant="soft" className="py-2 text-sm" onClick={() => add(-250)}>−250</Button>
        <Button variant="soft" className="py-2 text-sm" onClick={() => add(250)}>+250 ml</Button>
        <Button variant="soft" className="py-2 text-sm" onClick={() => add(500)}>+500 ml</Button>
        <Button variant="soft" className="py-2 text-sm" onClick={() => add(1000)}>+1 L</Button>
      </div>
    </Card>
  )
}

function SupplementsCard({ date }: { date: string }) {
  const supps = useLiveQuery(() => db.supplements.orderBy('order').filter((s) => s.active).toArray(), []) ?? []
  const taken = useLiveQuery(() => db.supplog.where('date').equals(date).toArray(), [date]) ?? []
  const [editing, setEditing] = useState(false)
  const has = (id: number) => taken.some((t) => t.suppId === id)
  const toggle = (id: number) => has(id) ? db.supplog.delete([date, id]) : db.supplog.put({ date, suppId: id })

  return (
    <Card>
      <div className="flex items-center mb-2">
        <p className="font-semibold flex-1">💊 Suplementos</p>
        <button className="text-sm text-orange-400" onClick={() => setEditing(true)}>Editar</button>
      </div>
      {supps.length === 0
        ? <p className="text-sm text-zinc-500">Añade los que tomes (creatina, vitamina D, omega 3…) y márcalos cada día.</p>
        : (
          <ul className="space-y-1">
            {supps.map((s) => (
              <li key={s.id}>
                <button onClick={() => toggle(s.id!)} className="flex items-center gap-3 w-full py-1.5 text-left">
                  <span className={`w-6 h-6 rounded-lg border flex items-center justify-center text-sm ${has(s.id!) ? 'bg-orange-400 border-orange-400 text-zinc-950' : 'border-zinc-600'}`}>{has(s.id!) && '✓'}</span>
                  <span className={`flex-1 ${has(s.id!) ? 'text-zinc-400 line-through' : ''}`}>{s.name}</span>
                  {s.dose && <span className="text-xs text-zinc-500">{s.dose}</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
      <SupplementsEditor open={editing} onClose={() => setEditing(false)} />
    </Card>
  )
}

function SupplementsEditor({ open, onClose }: { open: boolean; onClose: () => void }) {
  const supps = useLiveQuery(() => db.supplements.orderBy('order').toArray(), []) ?? []
  const [name, setName] = useState('')
  const [dose, setDose] = useState('')
  async function add() {
    if (!name.trim()) return
    await db.supplements.add({ name: name.trim(), dose: dose.trim() || undefined, active: true, order: Date.now() })
    setName(''); setDose('')
  }
  return (
    <Sheet open={open} onClose={onClose} title="Suplementos">
      <div className="space-y-3">
        <ul className="divide-y divide-zinc-800">
          {supps.map((s) => (
            <li key={s.id} className="flex items-center py-2 gap-2">
              <span className={`flex-1 ${s.active ? '' : 'text-zinc-500 line-through'}`}>{s.name}{s.dose && <span className="text-zinc-500 text-sm"> · {s.dose}</span>}</span>
              <button className="text-xs text-zinc-400 px-2" onClick={() => db.supplements.update(s.id!, { active: !s.active })}>{s.active ? 'Pausar' : 'Activar'}</button>
              <button className="text-zinc-500 px-2" aria-label="Borrar" onClick={() => confirm(`¿Borrar ${s.name}?`) && db.supplements.delete(s.id!)}>✕</button>
            </li>
          ))}
        </ul>
        <div className="flex gap-2">
          <input className={inputCls + ' flex-1'} placeholder="Nombre (p. ej. Creatina)" value={name} onChange={(e) => setName(e.target.value)} />
          <input className={inputCls + ' w-24'} placeholder="Dosis" value={dose} onChange={(e) => setDose(e.target.value)} />
        </div>
        <Button className="w-full" disabled={!name.trim()} onClick={add}>Añadir suplemento</Button>
      </div>
    </Sheet>
  )
}
