// Permisos mínimos (ASVS V4.1, V4.2): con todas las migraciones aplicadas sobre los permisos que Supabase da por
// omisión, lo único que alcanza una sesión de la app es lo de estas listas. Si una migración nueva abre algo, esta
// prueba falla: o se quitan los permisos en la migración, o se agrega aquí a propósito.
import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { abrirSupabase } from './__pruebas__/supabase.ts';

/** Funciones que una sesión con usuario puede llamar. Sin sesión (llave pública): ninguna. */
const FUNCIONES_SESION = [
  'admin_convertir_prospecto',
  'admin_resumen',
  'admin_rol',
  'compartido_mi_autor',
  'respaldo_sesion_correo',
];
/** Tablas y vistas con algún permiso para una sesión con usuario (la RLS decide qué filas). */
const TABLAS_SESION = [
  'admin_bitacora',
  'admin_clientes',
  'admin_comisiones_mes',
  'admin_miembros',
  'admin_parametros',
  'admin_prospectos',
  'admin_ventas',
  'consentimiento',
  'eventos_compartidos',
  'grupos_compartidos',
  'miembros_compartidos',
];

let db: PGlite;
const nombres = async (sql: string) =>
  (await db.query<{ nombre: string }>(sql)).rows.map((f) => f.nombre).sort();

beforeAll(async () => {
  db = await abrirSupabase();
});

const funciones = (rol: string) =>
  nombres(`select p.proname as nombre from pg_proc p
           where p.pronamespace = 'public'::regnamespace and p.prorettype <> 'trigger'::regtype
             and has_function_privilege('${rol}', p.oid, 'execute')`);
const tablas = (rol: string) =>
  nombres(`select c.relname as nombre from pg_class c
           where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v', 'm', 'p')
             and (has_table_privilege('${rol}', c.oid, 'select, insert, update, delete, truncate, references, trigger')
               or has_any_column_privilege('${rol}', c.oid, 'select, insert, update, references'))`);

describe('permisos de la base', () => {
  it('sin sesión (llave pública) no se alcanza ninguna tabla ni función', async () => {
    expect(await tablas('anon')).toEqual([]);
    expect(await funciones('anon')).toEqual([]);
  });

  it('una sesión con usuario solo alcanza lo de la lista', async () => {
    expect(await tablas('authenticated')).toEqual(TABLAS_SESION);
    expect(await funciones('authenticated')).toEqual(FUNCIONES_SESION);
  });

  it('toda tabla tiene seguridad por fila y ninguna sesión puede vaciarla', async () => {
    expect(
      await nombres(`select relname as nombre from pg_class
        where relnamespace = 'public'::regnamespace and relkind in ('r', 'p') and not relrowsecurity`),
    ).toEqual([]);
    expect(
      await nombres(`select relname as nombre from pg_class
        where relnamespace = 'public'::regnamespace and relkind = 'r'
          and has_table_privilege('authenticated', oid, 'truncate')`),
    ).toEqual([]);
  });

  it('las vistas respetan los permisos de quien consulta', async () => {
    expect(
      await nombres(`select relname as nombre from pg_class where relnamespace = 'public'::regnamespace
        and relkind = 'v' and not coalesce(reloptions, '{}') @> array['security_invoker=true']`),
    ).toEqual([]);
  });

  it('toda función con permisos elevados fija su esquema de búsqueda', async () => {
    expect(
      await nombres(`select proname as nombre from pg_proc where pronamespace = 'public'::regnamespace and prosecdef
        and not exists (select 1 from unnest(coalesce(proconfig, '{}')) c where c like 'search_path=%')`),
    ).toEqual([]);
  });

  it('el servidor conserva lo que necesita', async () => {
    const r = await db.query<{
      ok: boolean;
    }>(`select bool_and(has_function_privilege('service_role', oid, 'execute')) as ok
      from pg_proc where pronamespace = 'public'::regnamespace and proname in ('consumir_interpretacion',
      'devolver_interpretacion', 'consumir_turno_llm', 'aplicar_derecho_revenuecat', 'transferir_derecho_revenuecat',
      'registrar_lista_espera', 'anonimos_sin_uso_candidatos', 'compartido_crear', 'compartido_publicar')`);
    expect(r.rows).toEqual([{ ok: true }]);
  });

  it('lo que se cree después nace cerrado para la app', async () => {
    await db.exec('create table public.nueva_tabla (id int)');
    const r = await db.query(
      `select has_table_privilege('anon', 'nueva_tabla', 'select') as a, has_table_privilege('authenticated', 'nueva_tabla', 'select') as b`,
    );
    await db.exec('drop table public.nueva_tabla');
    expect(r.rows).toEqual([{ a: false, b: false }]);
  });
});
