-- =============================================================================
-- Explorador de Curvas · tablas para guardar proyectos en línea
-- Pegar completo en Supabase → SQL Editor → Run (proyecto de Supabase de Fábricas).
-- Se puede volver a ejecutar sin perder datos.
--
-- Solo agrega tablas con prefijo curvas_ y su propia función; no modifica nada de Fábricas.
-- Seguridad: Row Level Security; cada usuario solo lee y escribe sus propios registros.
-- =============================================================================

-- Gana el cambio más reciente según el reloj del dispositivo que lo hizo
create or replace function public.curvas_touch_row() returns trigger
language plpgsql as $$
begin
  if tg_op = 'UPDATE' and new.client_updated_at < old.client_updated_at then
    return null;
  end if;
  new.owner := coalesce(old.owner, new.owner, auth.uid());
  new.updated_at := clock_timestamp();
  return new;
end;
$$;

-- Proyectos (planta, cliente o levantamiento)
create table if not exists public.curvas_proyectos (
  id text primary key,
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  deleted boolean not null default false,
  client_updated_at bigint not null default 0,
  updated_at timestamptz not null default now()
);

-- Curvas medidas, una fila por curva
create table if not exists public.curvas_curvas (
  id text primary key,
  proyecto_id text not null,
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  deleted boolean not null default false,
  client_updated_at bigint not null default 0,
  updated_at timestamptz not null default now()
);

create index if not exists curvas_proyectos_owner_upd on public.curvas_proyectos (owner, updated_at);
create index if not exists curvas_curvas_owner_upd on public.curvas_curvas (owner, updated_at);

drop trigger if exists curvas_proyectos_touch on public.curvas_proyectos;
create trigger curvas_proyectos_touch before insert or update on public.curvas_proyectos
  for each row execute function public.curvas_touch_row();
drop trigger if exists curvas_curvas_touch on public.curvas_curvas;
create trigger curvas_curvas_touch before insert or update on public.curvas_curvas
  for each row execute function public.curvas_touch_row();

alter table public.curvas_proyectos enable row level security;
alter table public.curvas_curvas enable row level security;

do $$
declare
  t text;
begin
  foreach t in array array['curvas_proyectos', 'curvas_curvas'] loop
    execute format($f$
      drop policy if exists %1$s_select on public.%1$I;
      create policy %1$s_select on public.%1$I for select to authenticated using (owner = auth.uid());
      drop policy if exists %1$s_insert on public.%1$I;
      create policy %1$s_insert on public.%1$I for insert to authenticated with check (owner = auth.uid());
      drop policy if exists %1$s_update on public.%1$I;
      create policy %1$s_update on public.%1$I for update to authenticated
        using (owner = auth.uid()) with check (owner = auth.uid());
    $f$, t);
  end loop;
end;
$$;

grant select, insert, update on public.curvas_proyectos, public.curvas_curvas to authenticated;
