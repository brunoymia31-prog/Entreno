import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { db, MUSCLES, type Muscle } from '../db'
import { Button, inputCls, Sheet } from './ui'

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export function ExercisePicker({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (id: number) => void }) {
  const exercises = useLiveQuery(() => db.exercises.orderBy('name').toArray(), []) ?? []
  const [q, setQ] = useState('')
  const [muscle, setMuscle] = useState<Muscle | ''>('')
  const [creating, setCreating] = useState(false)
  const [newMuscle, setNewMuscle] = useState<Muscle>('Pecho')

  const list = useMemo(() => {
    const nq = norm(q.trim())
    return exercises.filter((e) => (!muscle || e.muscle === muscle) && (!nq || norm(e.name).includes(nq)))
  }, [exercises, q, muscle])

  const pick = (id: number) => { onPick(id); setQ(''); onClose() }

  async function create() {
    const name = q.trim()
    if (!name) return
    const id = await db.exercises.add({ name, muscle: newMuscle, custom: true })
    setCreating(false)
    pick(id as number)
  }

  return (
    <Sheet open={open} onClose={onClose} title="Añadir ejercicio">
      <input className={inputCls} placeholder="Buscar o escribir uno nuevo…" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="flex gap-2 overflow-x-auto py-3 -mx-4 px-4 no-scrollbar">
        {(['', ...MUSCLES] as const).map((m) => (
          <button key={m || 'all'} onClick={() => setMuscle(m)}
            className={`shrink-0 rounded-full px-3 py-1.5 text-sm ${muscle === m ? 'bg-lime-400 text-zinc-950' : 'bg-zinc-800 text-zinc-300'}`}>
            {m || 'Todos'}
          </button>
        ))}
      </div>
      {q.trim() && !creating && (
        <Button variant="soft" className="w-full mb-3" onClick={() => setCreating(true)}>+ Crear «{q.trim()}»</Button>
      )}
      {creating && (
        <div className="rounded-xl bg-zinc-800/60 p-3 mb-3 space-y-3">
          <p className="text-sm text-zinc-400">Grupo muscular de «{q.trim()}»</p>
          <select className={inputCls} value={newMuscle} onChange={(e) => setNewMuscle(e.target.value as Muscle)}>
            {MUSCLES.map((m) => <option key={m}>{m}</option>)}
          </select>
          <Button className="w-full" onClick={create}>Crear y añadir</Button>
        </div>
      )}
      <ul className="divide-y divide-zinc-800">
        {list.map((e) => (
          <li key={e.id}>
            <button onClick={() => pick(e.id!)} className="w-full text-left py-3 flex justify-between active:bg-zinc-800">
              <span>{e.name}</span>
              <span className="text-sm text-zinc-500">{e.muscle}</span>
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  )
}
