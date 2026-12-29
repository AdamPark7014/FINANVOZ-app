-- Repaso de seguridad (docs/13-SEGURIDAD.md). Cuatro cosas:
--   1. Permisos mínimos: cada tabla y función del esquema `public` queda solo para el rol que la usa. La RLS y las
--      funciones ya deciden; esto es la barrera de abajo, y lo que se cree después nace cerrado para la app.
--   2. Respaldos: se suben solo con la URL firmada de la Edge Function (que cuida el máximo de 4), nunca directo.
--   3. Gastos compartidos: topes por día para que nadie llene el disco.
--   4. Un grupo compartido sin miembros (los dos borraron su cuenta) se borra con sus eventos.
-- `_shared/permisos.test.ts` revisa todas las migraciones juntas con los permisos que Supabase da por omisión.

-- ── 1. Permisos mínimos ─────────────────────────────────────────────────────────────────────────────────────────
revoke all on
  public.lista_espera, public.lista_espera_intentos, public.lista_espera_resumen,
  public.derechos, public.nlu_uso_diario, public.nlu_uso_global, public.nlu_uso_resumen, public.revenuecat_eventos
  from public, anon, authenticated;
grant all on
  public.lista_espera, public.lista_espera_intentos, public.lista_espera_resumen,
  public.derechos, public.nlu_uso_diario, public.nlu_uso_global, public.nlu_uso_resumen, public.revenuecat_eventos
  to service_role;

revoke all on function
  public.registrar_lista_espera(text, text, jsonb, text, integer),
  public.consumir_interpretacion(uuid, integer),
  public.devolver_interpretacion(uuid),
  public.consumir_turno_llm(uuid, integer),
  public.aplicar_derecho_revenuecat(text, uuid[], text, timestamptz, boolean, bigint),
  public.transferir_derecho_revenuecat(text, uuid[], uuid[], bigint),
  public.anonimos_sin_uso_candidatos(integer),
  public.compartido_instante(timestamptz)
  from public, anon, authenticated;
-- Estas dos las usan las políticas de una sesión con usuario; sin sesión no hacen falta.
revoke all on function public.compartido_mi_autor(uuid), public.respaldo_sesion_correo() from public, anon;

alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke all on functions from anon, authenticated;

-- ── 2. Respaldos solo con URL firmada ───────────────────────────────────────────────────────────────────────────
drop policy respaldo_subir_propio on storage.objects;

-- ── 3. Topes de gastos compartidos ──────────────────────────────────────────────────────────────────────────────
-- Muy por encima de lo que hace una pareja: 10 grupos nuevos por persona y 1,000 eventos por grupo cada 24 horas.
create or replace function public.compartido_crear(p_usuario uuid, p_codigo_hash text, p_vence_en timestamptz)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_grupo uuid;
begin
  perform pg_advisory_xact_lock(hashtext('compartido:' || p_usuario::text));
  if (select count(*) from public.miembros_compartidos m
        join public.grupos_compartidos g on g.id = m.grupo_id
       where m.usuario = p_usuario and m.autor = 'a' and g.creado_en > now() - interval '24 hours') >= 10 then
    return jsonb_build_object('codigo', 'limite');
  end if;
  insert into public.grupos_compartidos (codigo_union_hash, codigo_autor, codigo_vence_en)
  values (p_codigo_hash, 'b', p_vence_en)
  returning id into v_grupo;
  insert into public.miembros_compartidos (grupo_id, usuario, autor) values (v_grupo, p_usuario, 'a');
  return jsonb_build_object('codigo', 'ok', 'grupo_id', v_grupo);
end;
$$;

-- El tope de eventos va en un disparador: vale igual para la Edge Function y para quien use PostgREST con su JWT.
-- Volver a publicar un evento que ya está no cuenta (la app reintenta con el mismo `id`).
create function public.compartido_tope_eventos() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.eventos_compartidos e where e.grupo_id = new.grupo_id and e.id = new.id) then
    return new;
  end if;
  if (select count(*) from public.eventos_compartidos e
       where e.grupo_id = new.grupo_id and e.recibido_en > clock_timestamp() - interval '24 hours') >= 1000 then
    raise exception 'limite' using errcode = 'PT429';
  end if;
  return new;
end;
$$;
create trigger eventos_compartidos_tope before insert on public.eventos_compartidos
  for each row execute function public.compartido_tope_eventos();

create or replace function public.compartido_publicar(p_usuario uuid, p_grupo uuid, p_eventos jsonb)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_autor text;
  v_cerrado timestamptz;
  e jsonb;
  v_fila public.eventos_compartidos%rowtype;
  v_salida jsonb := '[]'::jsonb;
begin
  select g.cerrado_en into v_cerrado from public.grupos_compartidos g where g.id = p_grupo for share;
  if not found then return jsonb_build_object('codigo', 'no_miembro'); end if;
  select m.autor into v_autor from public.miembros_compartidos m
   where m.grupo_id = p_grupo and m.usuario = p_usuario;
  if v_autor is null then return jsonb_build_object('codigo', 'no_miembro'); end if;
  if v_cerrado is not null then return jsonb_build_object('codigo', 'grupo_cerrado'); end if;
  for e in select * from jsonb_array_elements(p_eventos) loop
    insert into public.eventos_compartidos (grupo_id, id, autor, blob)
    values (p_grupo, (e ->> 'id')::uuid, v_autor, e ->> 'blob')
    on conflict (grupo_id, id) do nothing;
    select * into v_fila from public.eventos_compartidos where grupo_id = p_grupo and id = (e ->> 'id')::uuid;
    -- El mismo `id` con otro contenido u otro autor no se acepta (un evento es inmutable).
    if v_fila.autor <> v_autor or v_fila.blob <> e ->> 'blob' then
      return jsonb_build_object('codigo', 'conflicto');
    end if;
    v_salida := v_salida || jsonb_build_object('id', v_fila.id, 'recibido_en',
      public.compartido_instante(v_fila.recibido_en));
  end loop;
  return jsonb_build_object('codigo', 'ok', 'eventos', v_salida);
exception when sqlstate 'PT429' then
  -- El lote completo se deshace: la app lo conserva pendiente y lo reintenta.
  return jsonb_build_object('codigo', 'limite');
end;
$$;

-- ── 4. Grupos sin miembros ──────────────────────────────────────────────────────────────────────────────────────
create function public.compartido_borrar_grupo_vacio() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  delete from public.grupos_compartidos g
   where g.id = old.grupo_id
     and not exists (select 1 from public.miembros_compartidos m where m.grupo_id = old.grupo_id);
  return null;
end;
$$;
create trigger miembros_compartidos_vacio after delete on public.miembros_compartidos
  for each row execute function public.compartido_borrar_grupo_vacio();

revoke all on function public.compartido_tope_eventos(), public.compartido_borrar_grupo_vacio()
  from public, anon, authenticated;
