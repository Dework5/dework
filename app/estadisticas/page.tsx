import { createClient } from '@supabase/supabase-js'
import type { Metadata } from 'next'
import { EDICIONES_SD } from '@/lib/estatico'
import type { PreRenderedImages } from '@/lib/types'

// Panel privado de estadísticas de San Diego La Revista: lectores, páginas vistas y clics a cada anunciante.
// Se entra con dework.com.ar/estadisticas?clave=… (la clave está en la variable ESTADISTICAS_CLAVE de Vercel).
export const metadata: Metadata = { title: 'Estadísticas — Dework', robots: { index: false, follow: false } }

type Resumen = {
  lectores: number; paginas: number; clics: number; celular: number
  por_dia: { dia: string; lectores: number; clics: number }[]
  por_marca: { marca: string; total: number; revista: number; fuera: number }[]
  por_pagina: { pagina: number; vistas: number }[]
  ediciones: { edicion: string; lectores: number }[]
}

const PERIODOS: Record<string, { label: string; dias: number | null }> = {
  '7': { label: 'Últimos 7 días', dias: 7 },
  '30': { label: 'Últimos 30 días', dias: 30 },
  todo: { label: 'Desde el inicio', dias: null },
}

const fmt = (n: number) => n.toLocaleString('es-AR')
const diaCorto = (iso: string) => {
  const [, m, d] = iso.split('-')
  return `${parseInt(d)}/${parseInt(m)}`
}

// A qué nota corresponde cada página (para que "pág. 24" diga "Polo")
function nombrePagina(edicion: string | null, pagina: number): string {
  const ed = EDICIONES_SD.find(e => String(e.issue_number) === edicion) ?? EDICIONES_SD[0]
  let pij = ed?.page_images_json as PreRenderedImages | string | null
  if (typeof pij === 'string') { try { pij = JSON.parse(pij) } catch { pij = null } }
  const notas = (pij as PreRenderedImages | null)?.notas ?? []
  const n = notas.find(x => pagina >= x.desde && pagina <= x.hasta)
  if (n) return [n.seccion, [n.titulo, n.tituloCursiva].filter(Boolean).join(' ')].filter(Boolean).join(' · ')
  if (pagina === 1) return 'Tapa'
  return ''
}

function Formulario({ error }: { error?: boolean }) {
  return (
    <main className="min-h-screen flex items-center justify-center bg-dw-black px-6">
      <form method="get" className="w-full max-w-xs space-y-4 text-center">
        <p className="text-dw-gold text-[10px] tracking-[0.35em] uppercase">San Diego La Revista</p>
        <h1 className="font-display text-3xl text-dw-white">Estadísticas</h1>
        <input name="clave" type="password" placeholder="Clave" autoFocus
          className="w-full rounded-full border border-dw-border bg-dw-card px-5 py-3 text-dw-text outline-none focus:border-dw-gold" />
        {error && <p className="text-sm text-red-700">Clave incorrecta</p>}
        <button className="w-full rounded-full bg-dw-green px-5 py-3 text-[11px] tracking-[0.25em] uppercase text-white">Entrar</button>
      </form>
    </main>
  )
}

export default async function Estadisticas({ searchParams }: { searchParams: Promise<{ clave?: string; periodo?: string; ed?: string }> }) {
  const { clave, periodo = '30', ed } = await searchParams
  const correcta = process.env.ESTADISTICAS_CLAVE
  if (!clave || !correcta || clave !== correcta) return <Formulario error={!!clave} />

  const p = PERIODOS[periodo] ?? PERIODOS['30']
  const desde = p.dias ? new Date(Date.now() - p.dias * 86400000) : new Date('2020-01-01')
  const edicion = ed && ed !== 'todas' ? ed : null

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
  const { data, error } = await supabase.rpc('revista_resumen', { p_desde: desde.toISOString(), p_edicion: edicion })
  const r = data as Resumen | null

  const link = (cambios: Record<string, string>) => {
    const q = new URLSearchParams({ clave, periodo, ...(ed ? { ed } : {}), ...cambios })
    return `/estadisticas?${q.toString()}`
  }
  const pill = (activo: boolean) =>
    `rounded-full px-4 py-2 text-[10px] tracking-[0.18em] uppercase border transition-colors ${activo ? 'bg-dw-green text-white border-dw-green' : 'border-dw-border text-dw-sub hover:border-dw-gold'}`

  const maxDia = Math.max(1, ...(r?.por_dia ?? []).map(d => d.lectores))
  const maxMarca = Math.max(1, ...(r?.por_marca ?? []).map(m => m.total))
  const topPaginas = (r?.por_pagina ?? []).slice(0, 12)
  const maxPag = Math.max(1, ...topPaginas.map(x => x.vistas))
  const pctCel = r && r.lectores ? Math.round((r.celular / r.lectores) * 100) : 0

  return (
    <main className="min-h-screen bg-dw-black text-dw-text">
      <div className="mx-auto max-w-4xl px-5 py-10 space-y-10">
        <header className="space-y-2">
          <p className="text-dw-gold text-[10px] tracking-[0.35em] uppercase">San Diego La Revista · Privado</p>
          <h1 className="font-display text-4xl text-dw-white">Estadísticas</h1>
          <p className="text-dw-sub text-sm">Cuánta gente lee la revista en la web y cuántos clics le manda a cada anunciante.</p>
        </header>

        <nav className="flex flex-wrap gap-2">
          {Object.entries(PERIODOS).map(([k, v]) => (
            <a key={k} href={link({ periodo: k })} className={pill(k === periodo)}>{v.label}</a>
          ))}
        </nav>
        <nav className="flex flex-wrap gap-2 -mt-6">
          <a href={link({ ed: 'todas' })} className={pill(!edicion)}>Todas las ediciones</a>
          {EDICIONES_SD.slice(0, 4).map(e => (
            <a key={e.issue_number} href={link({ ed: String(e.issue_number) })} className={pill(edicion === String(e.issue_number))}>Nº {e.issue_number}</a>
          ))}
        </nav>

        {error || !r ? (
          <p className="rounded-xl border border-dw-border bg-dw-card p-6 text-dw-sub">No se pudieron cargar los datos ahora. Probá de nuevo en un rato.</p>
        ) : (
          <>
            <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                ['Lectores', fmt(r.lectores), 'personas que abrieron la revista'],
                ['Páginas vistas', fmt(r.paginas), r.lectores ? `${(r.paginas / r.lectores).toFixed(1).replace('.', ',')} por lector` : ''],
                ['Clics a anunciantes', fmt(r.clics), 'WhatsApp, web o Instagram'],
                ['Desde el celular', `${pctCel}%`, 'de los lectores'],
              ].map(([t, v, s]) => (
                <div key={t} className="rounded-xl border border-dw-border bg-dw-card p-4">
                  <p className="text-[10px] tracking-[0.18em] uppercase text-dw-muted">{t}</p>
                  <p className="font-display text-3xl text-dw-white mt-1 tabular-nums">{v}</p>
                  <p className="text-xs text-dw-sub mt-1">{s}</p>
                </div>
              ))}
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-2xl text-dw-white">Lectores por día</h2>
              {r.por_dia.length === 0 ? <p className="text-dw-sub text-sm">Todavía no hay lecturas en este período.</p> : (
                <div className="rounded-xl border border-dw-border bg-dw-card p-4 overflow-x-auto">
                  <div className="flex items-end gap-1 h-40 min-w-fit">
                    {r.por_dia.map(d => (
                      <div key={d.dia} className="flex flex-col items-center justify-end h-full w-7 shrink-0" title={`${diaCorto(d.dia)}: ${d.lectores} lectores, ${d.clics} clics`}>
                        <span className="text-[9px] text-dw-sub tabular-nums">{d.lectores || ''}</span>
                        <div className="w-5 rounded-t bg-dw-green" style={{ height: `${(d.lectores / maxDia) * 100}%`, minHeight: d.lectores ? 2 : 0 }} />
                        <span className="text-[9px] text-dw-muted mt-1 tabular-nums">{diaCorto(d.dia)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-2xl text-dw-white">Clics por anunciante</h2>
              <p className="text-dw-sub text-sm -mt-2">“Desde la revista” son los toques en el aviso; “otros” son los del link de Instagram, la web o WhatsApp.</p>
              {r.por_marca.length === 0 ? <p className="text-dw-sub text-sm">Todavía no hay clics en este período.</p> : (
                <ul className="rounded-xl border border-dw-border bg-dw-card divide-y divide-dw-border">
                  {r.por_marca.map(m => (
                    <li key={m.marca} className="p-4 space-y-2">
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="text-dw-white font-medium truncate">{m.marca}</span>
                        <span className="font-display text-xl text-dw-white tabular-nums">{fmt(m.total)}</span>
                      </div>
                      <div className="h-2 rounded-full bg-dw-surface overflow-hidden flex">
                        <div className="bg-dw-green" style={{ width: `${(m.revista / maxMarca) * 100}%` }} />
                        <div className="bg-dw-gold" style={{ width: `${(m.fuera / maxMarca) * 100}%` }} />
                      </div>
                      <p className="text-xs text-dw-sub">{fmt(m.revista)} desde la revista · {fmt(m.fuera)} otros</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-2xl text-dw-white">Páginas más vistas</h2>
              {topPaginas.length === 0 ? <p className="text-dw-sub text-sm">Todavía no hay páginas vistas en este período.</p> : (
                <ul className="rounded-xl border border-dw-border bg-dw-card divide-y divide-dw-border">
                  {topPaginas.map(x => (
                    <li key={x.pagina} className="p-3 flex items-center gap-3">
                      <span className="w-14 shrink-0 text-xs text-dw-muted tabular-nums">Pág. {x.pagina}</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-dw-text truncate">{nombrePagina(edicion, x.pagina) || '—'}</p>
                        <div className="h-1.5 mt-1 rounded-full bg-dw-surface overflow-hidden">
                          <div className="h-full bg-dw-green" style={{ width: `${(x.vistas / maxPag) * 100}%` }} />
                        </div>
                      </div>
                      <span className="w-12 text-right font-display text-lg text-dw-white tabular-nums">{fmt(x.vistas)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {!edicion && r.ediciones.length > 1 && (
              <section className="space-y-3">
                <h2 className="font-display text-2xl text-dw-white">Lectores por edición</h2>
                <ul className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {r.ediciones.map(e => (
                    <li key={e.edicion} className="rounded-xl border border-dw-border bg-dw-card p-4">
                      <p className="text-[10px] tracking-[0.18em] uppercase text-dw-muted">Nº {e.edicion}</p>
                      <p className="font-display text-2xl text-dw-white tabular-nums">{fmt(e.lectores)}</p>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <p className="text-xs text-dw-muted">Se cuenta desde el 4 de diciembre de 2026. Un lector es una visita: si la misma persona vuelve otro día, cuenta de nuevo.</p>
          </>
        )}
      </div>
    </main>
  )
}
