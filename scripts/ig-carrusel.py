#!/usr/bin/env python3
"""Arma los carruseles de Instagram de San Diego La Revista (1080x1350) desde un JSON.

Uso:  python3 scripts/ig-carrusel.py ig-src/146/polo.json

SIEMPRE 8 placas por carrusel (si no hay fotos suficientes, placas de texto: "texto", "cita", "datos").
Tipos de placa: portada, foto, par (2 verticales), apiladas (2 horizontales), texto, cita, datos, cierre.

Reglas de fotos (para no cortar cabezas):
  - cada foto lleva "foco": [x, y] (0..1) = punto que tiene que quedar adentro y centrado,
    normalmente el medio de las caras; el recorte nunca corta por encima de "arriba" (0..1).
  - "ajuste": "cubrir" (llena el recuadro) o "entera" (foto completa sobre fondo, sin recortar nada).
  Después de generar, SIEMPRE mirar cada placa antes de subirla.
"""
import json, sys, base64, io, os, html
from pathlib import Path
from PIL import Image, ImageFilter

RAIZ = Path(__file__).resolve().parent.parent
FUENTES = Path(os.environ.get('FUENTES', '/tmp/fonts'))
W, H = 1080, 1350
CREMA, VERDE, TERRA, ORO, VERDE2, TINTA = '#F3F0E9', '#1F3A2B', '#B4593A', '#B08D57', '#2E6A4C', '#1E2A24'


def recorte(src, bw, bh, foco=(0.5, 0.4), arriba=None, ajuste='cubrir'):
    im = Image.open(RAIZ / src if not Path(src).is_absolute() else src).convert('RGB')
    if ajuste == 'entera':
        fondo = im.resize((bw, bh)).filter(ImageFilter.GaussianBlur(40))
        fondo = Image.blend(fondo, Image.new('RGB', (bw, bh), (20, 30, 24)), 0.45)
        e = min(bw / im.width, bh / im.height) * 0.94
        f = im.resize((int(im.width * e), int(im.height * e)), Image.LANCZOS)
        fondo.paste(f, ((bw - f.width) // 2, (bh - f.height) // 2))
        return fondo
    e = max(bw / im.width, bh / im.height)
    cw, ch = bw / e, bh / e
    x = min(max(foco[0] * im.width - cw / 2, 0), im.width - cw)
    y = min(max(foco[1] * im.height - ch / 2, 0), im.height - ch)
    if arriba is not None:
        y = min(y, arriba * im.height)
    return im.crop((int(x), int(y), int(x + cw), int(y + ch))).resize((bw, bh), Image.LANCZOS)


def uri(im):
    b = io.BytesIO(); im.save(b, 'JPEG', quality=92)
    return 'data:image/jpeg;base64,' + base64.b64encode(b.getvalue()).decode()


def ff(nombre, archivo, estilo='normal', peso=400):
    p = next(FUENTES.glob(f'**/files/{archivo}'))
    return f"@font-face{{font-family:'{nombre}';src:url('file://{p}');font-style:{estilo};font-weight:{peso}}}"


CSS = ''.join([
    ff('Bodoni', 'bodoni-moda-latin-400-normal.woff2'), ff('Bodoni', 'bodoni-moda-latin-400-italic.woff2', 'italic'),
    ff('Caslon', 'libre-caslon-text-latin-400-normal.woff2'), ff('Caslon', 'libre-caslon-text-latin-400-italic.woff2', 'italic'),
    ff('Inter', 'inter-latin-500-normal.woff2', peso=500), ff('Inter', 'inter-latin-600-normal.woff2', peso=600),
]) + f"""
*{{margin:0;padding:0;box-sizing:border-box}} body{{width:{W}px;height:{H}px;overflow:hidden;font-family:Caslon}}
.p{{position:relative;width:{W}px;height:{H}px;background:{CREMA};color:{TINTA}}}
.f{{position:absolute;left:0;right:0;bottom:44px;padding:0 60px;display:flex;justify-content:space-between;
   font:500 21px Inter;letter-spacing:.16em;text-transform:uppercase;color:#7c7a72}}
.osc .f{{color:rgba(255,255,255,.75)}}
.marca{{position:absolute;right:60px;top:50px;font:400 30px Bodoni;color:#fff;text-shadow:0 1px 12px rgba(0,0,0,.45)}}
.marca i{{color:#E8B48F}}
h1{{font:400 76px/1.06 Bodoni;letter-spacing:-.01em}} h1 i,h2 i{{color:{TERRA}}}
.tag{{display:inline-block;background:#F2DDD1;color:{TERRA};font:600 22px Inter;letter-spacing:.2em;padding:10px 16px;border-radius:6px;margin-bottom:28px}}
.baj{{font:400 30px/1.45 Caslon;color:#3b3f3a;margin-top:22px}}
.cap{{position:absolute;left:0;right:0;bottom:0;padding:200px 60px 110px;color:#fff;
   background:linear-gradient(transparent,rgba(10,20,14,.85));font:italic 400 32px/1.4 Caslon}}
.q{{font:italic 400 66px/1.18 Bodoni;color:#F3EBDD}}
.qs{{font:600 22px Inter;letter-spacing:.2em;color:{ORO};margin-top:30px;text-transform:uppercase}}
.cta{{background:{VERDE2};border-radius:18px;padding:36px;color:#fff}}
.cta b{{display:block;font:400 48px Bodoni}} .cta span{{font:500 26px Inter;opacity:.9}}
"""


def placa(s, i, n, d):
    pie = f'<div class="f"><span>{s.get("pie", d["pie"])}</span><span>{i}/{n}</span></div>'
    t = s['tipo']
    if t == 'portada':
        alto = s.get('alto', 760)
        img = uri(recorte(s['foto'], W, alto, s.get('foco', (.5, .4)), s.get('arriba'), s.get('ajuste', 'cubrir')))
        return f'''<div class="p"><img src="{img}" style="position:absolute;top:0;left:0;width:{W}px;height:{alto}px">
<div class="marca">San Diego <i>la revista</i></div>
<div style="position:absolute;top:{alto + 60}px;left:60px;right:60px"><div class="tag">{d["seccion"]}</div>
<h1>{s["titulo"]}</h1><div class="baj">{s["bajada"]}</div></div>
<div class="f"><span>Deslizá →</span><span>{i}/{n}</span></div></div>'''
    if t == 'foto':
        img = uri(recorte(s['foto'], W, H, s.get('foco', (.5, .4)), s.get('arriba'), s.get('ajuste', 'cubrir')))
        cap = f'<div class="cap">{s["texto"]}</div>' if s.get('texto') else ''
        return f'<div class="p osc"><img src="{img}" style="position:absolute;inset:0;width:{W}px;height:{H}px">{cap}{pie}</div>'
    if t == 'par':
        # dos fotos verticales lado a lado (para fotos angostas que a pantalla completa se verían pixeladas)
        fw, fh = (W - 120 - 20) // 2, s.get('alto', 900)
        imgs = ''.join(f'<img src="{uri(recorte(f["foto"], fw, fh, f.get("foco", (.5, .4)), f.get("arriba")))}" '
                       f'style="width:{fw}px;height:{fh}px;border-radius:10px;object-fit:cover">' for f in s['fotos'])
        tit = f'<h1 style="font-size:58px;margin-bottom:34px">{s["titulo"]}</h1>' if s.get('titulo') else ''
        return f'''<div class="p"><div style="position:absolute;top:{s.get("top", 80)}px;left:60px;right:60px">{tit}
<div style="display:flex;gap:20px">{imgs}</div>
<div class="baj" style="margin-top:30px">{s.get("texto", "")}</div></div>{pie}</div>'''
    if t == 'apiladas':
        # dos fotos horizontales, una arriba de la otra
        fw, fh = W - 120, s.get('alto', 470)
        imgs = ''.join(f'<img src="{uri(recorte(f["foto"], fw, fh, f.get("foco", (.5, .4)), f.get("arriba"), f.get("ajuste", "cubrir")))}" '
                       f'style="width:{fw}px;height:{fh}px;border-radius:10px;display:block;margin-bottom:20px">' for f in s['fotos'])
        tit = f'<h1 style="font-size:54px;margin-bottom:28px">{s["titulo"]}</h1>' if s.get('titulo') else ''
        return f'''<div class="p"><div style="position:absolute;top:{s.get("top", 70)}px;left:60px;right:60px">{tit}{imgs}
<div class="baj" style="margin-top:10px;font-size:28px">{s.get("texto", "")}</div></div>{pie}</div>'''
    if t == 'texto':
        # texto (párrafo y/o lista) con foto opcional arriba
        alto = s.get('alto', 620)
        img = ''
        if s.get('foto'):
            img = f'<img src="{uri(recorte(s["foto"], W, alto, s.get("foco", (.5, .4)), s.get("arriba"), s.get("ajuste", "cubrir")))}" style="position:absolute;top:0;left:0;width:{W}px;height:{alto}px">'
        top = alto + 60 if img else 150
        lista = ''.join(f'<li style="margin-bottom:10px">{x}</li>' for x in s.get('lista', []))
        lista = f'<ul class="baj" style="padding-left:34px;font-size:{s.get("tam", 30)}px">{lista}</ul>' if lista else ''
        par = f'<div class="baj" style="font-size:{s.get("tam", 30)}px">{s["texto"]}</div>' if s.get('texto') else ''
        tag = f'<div class="tag">{s.get("tag", d["seccion"])}</div>' if not img else ''
        return f'''<div class="p">{img}<div style="position:absolute;top:{top}px;left:60px;right:60px">{tag}
<h1 style="font-size:{s.get("tamt", 62)}px">{s["titulo"]}</h1>{par}{lista}</div>{pie}</div>'''
    if t == 'cita':
        img = ''
        if s.get('foto'):
            img = f'<img src="{uri(recorte(s["foto"], W, 700, s.get("foco", (.5, .4)), s.get("arriba"), s.get("ajuste", "cubrir")))}" style="position:absolute;top:0;left:0;width:{W}px;height:700px">'
        top = 770 if img else 360
        return f'''<div class="p osc" style="background:{VERDE}">{img}<div style="position:absolute;top:{top}px;left:70px;right:70px">
<div class="q">“{s["texto"]}”</div><div class="qs">{s.get("firma", d["seccion"] + " · Edición n° " + d["numero"])}</div></div>{pie}</div>'''
    if t == 'datos':
        cel = ''.join(f'<div style="background:#fff;border:1px solid #e4ddd0;border-radius:14px;padding:34px 24px;text-align:center">'
                      f'<div style="font:400 92px Bodoni;color:{TERRA}">{a}</div><div style="font:500 23px/1.35 Inter;color:#55584f;margin-top:10px">{b}</div></div>'
                      for a, b in s['items'])
        return f'''<div class="p"><div style="position:absolute;top:150px;left:60px;right:60px"><div class="tag">{s.get("tag", d["seccion"])}</div>
<h1 style="font-size:70px">{s["titulo"]}</h1><div class="baj">{s.get("bajada", "")}</div>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:22px;margin-top:50px">{cel}</div></div>{pie}</div>'''
    if t == 'cierre':
        tapa = uri(recorte(s.get('tapa', d['tapa']), 400, 520))
        return f'''<div class="p osc" style="background:{VERDE}"><div style="position:absolute;top:200px;left:0;right:0;text-align:center">
<img src="{tapa}" style="width:400px;height:520px;border-radius:8px;box-shadow:0 30px 60px rgba(0,0,0,.45)"></div>
<div style="position:absolute;top:800px;left:60px;right:60px"><div class="cta"><b>Leé la nota completa</b>
<span>Gratis, en la revista online · link en la bio · dework.com.ar</span></div>
<div style="font:400 28px Caslon;color:#E9E3D6;margin-top:26px">San Diego La Revista · Edición n° {d["numero"]} · {d["mes"]}</div></div>
<div class="f"><span>@countrysandiegolarevista</span><span>{i}/{n}</span></div></div>'''
    raise ValueError(t)


def main(spec):
    d = json.loads(Path(spec).read_text())
    from playwright.sync_api import sync_playwright
    out = RAIZ / 'public' / d['salida'].lstrip('/')
    out.mkdir(parents=True, exist_ok=True)
    for f in out.glob('*.jpg'): f.unlink()
    n = len(d['placas'])
    # Regla de Vicky: todos los carruseles llevan SIEMPRE 8 placas; si no hay fotos, se completan con placas de texto (texto, cita, datos)
    if n != 8:
        sys.exit(f'✗ El carrusel tiene {n} placas y tienen que ser 8. Si faltan fotos, sumá placas "texto", "cita" o "datos".')
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--allow-file-access-from-files'])
        pg = b.new_page(viewport={'width': W, 'height': H})
        for i, s in enumerate(d['placas'], 1):
            h = f'<html><head><meta charset="utf-8"><style>{CSS}</style></head><body>{placa(s, i, n, d)}</body></html>'
            tmp = Path('/tmp/_placa.html'); tmp.write_text(h)
            pg.goto(f'file://{tmp}'); pg.evaluate('document.fonts.ready')
            png = pg.screenshot()
            Image.open(io.BytesIO(png)).convert('RGB').save(out / f'{i:02d}.jpg', quality=90, optimize=True)
        b.close()
    print('\n'.join(f'{d["salida"]}/{i:02d}.jpg' for i in range(1, n + 1)))


if __name__ == '__main__':
    main(sys.argv[1])
