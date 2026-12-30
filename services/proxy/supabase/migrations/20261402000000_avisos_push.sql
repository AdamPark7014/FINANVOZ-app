-- Aviso al teléfono de la otra persona cuando hay algo nuevo en un gasto compartido (docs/03-ARQUITECTURA.md §6).
-- El servidor no puede leer los eventos (van cifrados), así que el aviso es genérico: sin nombres, montos ni grupo.
-- Aquí solo vive a qué teléfono avisar: el identificador que da Google o Apple, su horario silencioso y cuándo se le
-- avisó por última vez. Se borra al apagar el aviso, al salir del grupo, al borrar los datos o la cuenta.
--
-- Acceso: solo la Edge Function `compartido` (service role). Ninguna sesión de la app lee ni escribe esta tabla.
-- No depende de `20261302000000_permisos_minimos.sql`: quita sus propios permisos.

create table public.dispositivos_push (
  token text primary key check (char_length(token) between 32 and 4096 and token ~ '^[A-Za-z0-9_:.-]+$'),
  usuario uuid not null references auth.users (id) on delete cascade,
  plataforma text not null check (plataforma in ('android', 'ios')),
  -- Minutos desde la medianoche del teléfono; los dos nulos o iguales = sin horario silencioso.
  silencio_inicio smallint check (silencio_inicio between 0 and 1439),
  silencio_fin smallint check (silencio_fin between 0 and 1439),
  -- Minutos que se suman a UTC para tener la hora del teléfono (México: -360).
  desfase_min smallint not null default 0 check (desfase_min between -720 and 840),
  actualizado_en timestamptz not null default now(),
  avisado_en timestamptz,
  check ((silencio_inicio is null) = (silencio_fin is null))
);

create index dispositivos_push_usuario on public.dispositivos_push (usuario);

alter table public.dispositivos_push enable row level security;
revoke all on public.dispositivos_push from public, anon, authenticated;
grant all on public.dispositivos_push to service_role;

-- POST /compartido/dispositivo (alta): guarda o actualiza este teléfono. Si el identificador era de otra sesión, pasa
-- a esta (la app se borró y se volvió a instalar). Cinco teléfonos por persona; sobra el que lleva más sin abrirse.
create function public.compartido_dispositivo_alta(
  p_usuario uuid, p_token text, p_plataforma text, p_silencio_inicio integer, p_silencio_fin integer,
  p_desfase_min integer
) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('dispositivos_push:' || p_usuario::text));
  delete from public.dispositivos_push where actualizado_en < now() - interval '180 days';
  insert into public.dispositivos_push as d
    (token, usuario, plataforma, silencio_inicio, silencio_fin, desfase_min)
  values (p_token, p_usuario, p_plataforma, p_silencio_inicio, p_silencio_fin, p_desfase_min)
  on conflict (token) do update
    set usuario = excluded.usuario, plataforma = excluded.plataforma,
        silencio_inicio = excluded.silencio_inicio, silencio_fin = excluded.silencio_fin,
        desfase_min = excluded.desfase_min, actualizado_en = clock_timestamp();
  delete from public.dispositivos_push d
   where d.usuario = p_usuario and d.token <> p_token and d.token not in (
     select o.token from public.dispositivos_push o
      where o.usuario = p_usuario and o.token <> p_token
      order by o.actualizado_en desc, o.token limit 4);
  return jsonb_build_object('codigo', 'ok');
end;
$$;

-- POST /compartido/dispositivo (baja): deja de avisar a este teléfono. Idempotente; solo quita los propios.
create function public.compartido_dispositivo_baja(p_usuario uuid, p_token text) returns jsonb
language sql security definer
set search_path = ''
as $$
  delete from public.dispositivos_push where token = p_token and usuario = p_usuario;
  select jsonb_build_object('codigo', 'ok');
$$;

-- Tras publicar: los teléfonos de la otra persona a los que toca avisar, ya marcados como avisados. Vacío si no hubo
-- nada nuevo en el último minuto (una publicación repetida no avisa) o si se les avisó hace menos de 5 minutos.
-- `silencio`: el teléfono está en su horario silencioso y el aviso debe llegar sin sonido.
create function public.compartido_avisar(p_usuario uuid, p_grupo uuid) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_autor text;
  v_destinos jsonb;
begin
  select m.autor into v_autor
    from public.miembros_compartidos m join public.grupos_compartidos g on g.id = m.grupo_id
   where m.grupo_id = p_grupo and m.usuario = p_usuario and g.cerrado_en is null;
  if v_autor is null or not exists (
    select 1 from public.eventos_compartidos e
     where e.grupo_id = p_grupo and e.autor = v_autor and e.recibido_en > clock_timestamp() - interval '1 minute'
  ) then
    return jsonb_build_object('codigo', 'ok', 'destinos', '[]'::jsonb);
  end if;
  with avisados as (
    update public.dispositivos_push d set avisado_en = clock_timestamp()
     where d.usuario in (
             select m.usuario from public.miembros_compartidos m
              where m.grupo_id = p_grupo and m.usuario <> p_usuario)
       and (d.avisado_en is null or d.avisado_en < clock_timestamp() - interval '5 minutes')
    returning d.token, d.plataforma, d.silencio_inicio as i, d.silencio_fin as f,
      ((floor(extract(epoch from clock_timestamp()) / 60)::bigint + d.desfase_min) % 1440)::integer as minuto
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'token', a.token, 'plataforma', a.plataforma,
           'silencio', coalesce(case
             when a.i = a.f then false
             when a.i < a.f then a.minuto >= a.i and a.minuto < a.f
             else a.minuto >= a.i or a.minuto < a.f
           end, false))), '[]'::jsonb)
    into v_destinos from avisados a;
  return jsonb_build_object('codigo', 'ok', 'destinos', v_destinos);
end;
$$;

-- Google o Apple dijeron que el identificador ya no existe (app desinstalada): se borra.
create function public.compartido_dispositivos_invalidos(p_tokens jsonb) returns jsonb
language sql security definer
set search_path = ''
as $$
  delete from public.dispositivos_push where token in (select jsonb_array_elements_text(p_tokens));
  select jsonb_build_object('codigo', 'ok');
$$;

revoke all on function
  public.compartido_dispositivo_alta(uuid, text, text, integer, integer, integer),
  public.compartido_dispositivo_baja(uuid, text),
  public.compartido_avisar(uuid, uuid),
  public.compartido_dispositivos_invalidos(jsonb)
  from public, anon, authenticated;
grant execute on function
  public.compartido_dispositivo_alta(uuid, text, text, integer, integer, integer),
  public.compartido_dispositivo_baja(uuid, text),
  public.compartido_avisar(uuid, uuid),
  public.compartido_dispositivos_invalidos(jsonb)
  to service_role;
