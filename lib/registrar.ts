// Registro liviano de lecturas, páginas y clics de la revista (lo muestra /estadisticas).
// Usa sendBeacon para que el clic quede guardado aunque el navegador se vaya enseguida a otra página.
export type Evento = { tipo: 'vista' | 'pagina' | 'click'; edicion?: string; pagina?: number; destino?: string; marca?: string }

function sesion(): string {
  try {
    const k = 'dw_sid'
    let sid = sessionStorage.getItem(k)
    if (!sid) { sid = crypto.randomUUID(); sessionStorage.setItem(k, sid) }
    return sid
  } catch { return 'sin-sesion' }
}

// Evita contar dos veces lo mismo en la misma visita (ej. volver a la misma página)
export function registrarUnaVez(clave: string, ev: Evento) {
  try {
    const k = 'dw_ev_' + clave
    if (sessionStorage.getItem(k)) return
    sessionStorage.setItem(k, '1')
  } catch {}
  registrar(ev)
}

export function registrar(ev: Evento) {
  try {
    const body = JSON.stringify({ ...ev, sesion: sesion() })
    if (navigator.sendBeacon) navigator.sendBeacon('/api/evento', new Blob([body], { type: 'application/json' }))
    else fetch('/api/evento', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {})
  } catch {}
}
