import { useEffect, useRef, useState } from 'react'

declare global {
  interface Window { BarcodeDetector?: new (o?: { formats: string[] }) => { detect: (s: CanvasImageSource) => Promise<{ rawValue: string }[]> } }
}

/** Escáner de códigos de barras a pantalla completa. Usa el detector nativo (Android) o ZXing (iPhone). */
export function Scanner({ onResult, onClose }: { onResult: (code: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [err, setErr] = useState('')
  const [manual, setManual] = useState('')

  useEffect(() => {
    let stop = false
    let stream: MediaStream | null = null
    let zxStop: (() => void) | null = null
    const done = (code: string) => { if (stop) return; stop = true; navigator.vibrate?.(60); onResult(code) }

    ;(async () => {
      try {
        if (window.BarcodeDetector) {
          stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
          const v = video.current!
          v.srcObject = stream
          await v.play()
          const det = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'] })
          const tick = async () => {
            if (stop) return
            try { const r = await det.detect(v); if (r[0]) return done(r[0].rawValue) } catch { /* sigue */ }
            setTimeout(tick, 200)
          }
          tick()
        } else {
          const { BrowserMultiFormatReader } = await import('@zxing/browser')
          const reader = new BrowserMultiFormatReader()
          const ctrl = await reader.decodeFromConstraints({ video: { facingMode: 'environment' } }, video.current!, (res) => { if (res) done(res.getText()) })
          zxStop = () => ctrl.stop()
        }
      } catch {
        setErr('No se pudo abrir la cámara. Revisa los permisos o escribe el código a mano.')
      }
    })()

    return () => { stop = true; stream?.getTracks().forEach((t) => t.stop()); zxStop?.() }
  }, [onResult])

  return (
    <div className="fixed inset-0 z-[60] bg-black flex flex-col">
      <div className="flex items-center justify-between p-4 pt-safe">
        <p className="font-semibold">Escanear código de barras</p>
        <button onClick={onClose} className="p-2 text-zinc-300" aria-label="Cerrar">✕</button>
      </div>
      <div className="relative flex-1 overflow-hidden">
        <video ref={video} className="absolute inset-0 w-full h-full object-cover" playsInline muted />
        <div className="absolute inset-x-10 top-1/2 -translate-y-1/2 h-40 border-2 border-orange-400 rounded-2xl" />
        {err && <p className="absolute inset-x-4 top-4 rounded-xl bg-zinc-900 p-3 text-sm text-amber-300">{err}</p>}
      </div>
      <div className="p-4 pb-safe flex gap-2 bg-zinc-950">
        <input inputMode="numeric" className="flex-1 rounded-xl bg-zinc-800 px-3 py-3 outline-none" placeholder="O escribe el código" value={manual} onChange={(e) => setManual(e.target.value.replace(/\D/g, ''))} />
        <button className="rounded-xl bg-orange-400 text-zinc-950 font-semibold px-4" disabled={manual.length < 8} onClick={() => onResult(manual)}>Buscar</button>
      </div>
    </div>
  )
}
