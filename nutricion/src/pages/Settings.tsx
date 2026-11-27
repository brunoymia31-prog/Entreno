import { useEffect, useRef, useState } from 'react'
import { exportAll, importAll } from '../db'
import { Button, Card, Header } from '../components/ui'
import { download, fmtDate } from '../util'

export default function Settings() {
  const file = useRef<HTMLInputElement>(null)
  const [persisted, setPersisted] = useState<boolean | null>(null)
  const [msg, setMsg] = useState('')
  const last = Number(localStorage.getItem('nutricion.lastBackup') || 0)
  const standalone = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent)

  useEffect(() => { navigator.storage?.persisted?.().then(setPersisted) }, [])

  async function doExport() {
    download(`nutricion-copia-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(await exportAll()))
    localStorage.setItem('nutricion.lastBackup', String(Date.now()))
    setMsg('Copia descargada ✔')
  }
  async function doImport(f: File) {
    if (!confirm('Esto sustituirá TODOS los datos actuales por los de la copia. ¿Seguir?')) return
    try { await importAll(JSON.parse(await f.text())); setMsg('Copia restaurada ✔') } catch (e) { setMsg('Error: ' + (e as Error).message) }
  }

  return (
    <>
      <Header title="Ajustes" back />
      <div className="p-4 space-y-4">
        <Card className="space-y-3">
          <p className="font-semibold">Copia de seguridad</p>
          <p className="text-sm text-zinc-400">Tus datos viven solo en este móvil. Descarga una copia de vez en cuando y guárdala en Drive, iCloud o donde quieras.</p>
          <p className="text-sm text-zinc-500">Última copia: {last ? fmtDate(last, { day: 'numeric', month: 'long', year: 'numeric' }) : 'nunca'}</p>
          <Button className="w-full" onClick={doExport}>Descargar copia</Button>
          <Button variant="soft" className="w-full" onClick={() => file.current?.click()}>Restaurar desde archivo</Button>
          <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) doImport(f); e.target.value = '' }} />
          {msg && <p className="text-sm text-orange-300">{msg}</p>}
        </Card>
        {!standalone && (
          <Card className="space-y-2">
            <p className="font-semibold">Instalar en el móvil</p>
            {ios
              ? <p className="text-sm text-zinc-400">En Safari: botón <b>Compartir</b> → <b>Añadir a pantalla de inicio</b>. Es importante en iPhone para que no se borren los datos.</p>
              : <p className="text-sm text-zinc-400">En Chrome: menú <b>⋮</b> → <b>Instalar aplicación</b> (o «Añadir a pantalla de inicio»).</p>}
          </Card>
        )}
        <Card className="text-sm text-zinc-400 space-y-1">
          <p>Almacenamiento protegido: {persisted == null ? '—' : persisted ? 'sí ✔' : 'no (instala la app y haz copias)'}</p>
          <p>Búsqueda y escáner de productos con <b>Open Food Facts</b>, base de datos abierta y colaborativa. Revisa los valores: a veces tienen errores.</p>
          <p>Alimentos básicos con valores aproximados de tablas BEDCA/USDA.</p>
        </Card>
      </div>
    </>
  )
}
