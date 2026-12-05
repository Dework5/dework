-- Estadísticas de la revista: lecturas, páginas vistas y clics (los muestra /estadisticas)
create table if not exists public.revista_eventos (
  id          bigint generated always as identity primary key,
  creado      timestamptz not null default now(),
  tipo        text not null check (tipo in ('vista','pagina','click')),
  edicion     text,
  pagina      int,
  destino     text,
  marca       text,
  sesion      text,
  dispositivo text
);
create index if not exists revista_eventos_tipo_creado on public.revista_eventos (tipo, creado);
create index if not exists revista_eventos_edicion on public.revista_eventos (edicion);
-- Solo el servidor (service role) lee y escribe
alter table public.revista_eventos enable row level security;

create or replace function public.revista_resumen(p_desde timestamptz, p_edicion text default null)
returns jsonb language sql stable security definer set search_path = public as $$
  with ev as (
    select * from revista_eventos
    where creado >= p_desde
      and (p_edicion is null or edicion = p_edicion)
  )
  select jsonb_build_object(
    'lectores',  (select count(distinct sesion) from ev where tipo in ('vista','pagina')),
    'paginas',   (select count(*) from ev where tipo = 'pagina'),
    'clics',     (select count(*) from ev where tipo = 'click'),
    'celular',   (select count(distinct sesion) from ev where tipo in ('vista','pagina') and dispositivo = 'celular'),
    'por_dia',   coalesce((select jsonb_agg(d order by d->>'dia') from (
                   select jsonb_build_object('dia', to_char(creado at time zone 'America/Argentina/Buenos_Aires','YYYY-MM-DD'),
                     'lectores', count(distinct sesion) filter (where tipo in ('vista','pagina')),
                     'clics', count(*) filter (where tipo = 'click')) d
                   from ev group by to_char(creado at time zone 'America/Argentina/Buenos_Aires','YYYY-MM-DD')) x), '[]'::jsonb),
    'por_marca', coalesce((select jsonb_agg(m order by (m->>'total')::int desc) from (
                   select jsonb_build_object('marca', coalesce(marca, destino),
                     'total', count(*),
                     'revista', count(*) filter (where edicion is not null and edicion <> 'web'),
                     'fuera', count(*) filter (where edicion is null or edicion = 'web')) m
                   from ev where tipo = 'click' group by coalesce(marca, destino)) x), '[]'::jsonb),
    'por_pagina', coalesce((select jsonb_agg(p order by (p->>'vistas')::int desc) from (
                   select jsonb_build_object('pagina', pagina, 'vistas', count(*)) p
                   from ev where tipo = 'pagina' and pagina is not null group by pagina) x), '[]'::jsonb),
    'ediciones', coalesce((select jsonb_agg(e order by (e->>'edicion') desc) from (
                   select jsonb_build_object('edicion', edicion, 'lectores', count(distinct sesion)) e
                   from ev where tipo in ('vista','pagina') and edicion is not null group by edicion) x), '[]'::jsonb)
  );
$$;
revoke all on function public.revista_resumen(timestamptz, text) from public, anon, authenticated;
