import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

const TIPOS = new Set(['vista', 'pagina', 'click'])
const corto = (v: unknown, n = 300) => (typeof v === 'string' ? v.slice(0, n) : null)

// Guarda una lectura, una página vista o un clic (a un anunciante, Instagram, WhatsApp…).
export async function POST(req: NextRequest) {
  try {
    const b = await req.json()
    if (!TIPOS.has(b?.tipo)) return NextResponse.json({ error: 'tipo' }, { status: 400 })
    const pagina = Number.isInteger(b.pagina) && b.pagina > 0 && b.pagina < 1000 ? b.pagina : null
    const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
    await supabase.from('revista_eventos').insert({
      tipo: b.tipo,
      edicion: corto(b.edicion, 40),
      pagina,
      destino: corto(b.destino),
      marca: corto(b.marca, 120),
      sesion: corto(b.sesion, 64),
      dispositivo: /Mobi|Android|iPhone/i.test(req.headers.get('user-agent') ?? '') ? 'celular' : 'compu',
    })
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ error: 'error' }, { status: 500 })
  }
}
