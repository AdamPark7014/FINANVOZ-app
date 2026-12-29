// Base de pruebas parecida a producción: PGlite con los roles, los esquemas `auth` y `storage` (dobles mínimos), los
// permisos que Supabase da por omisión en `public` (todo a anon, authenticated y service_role: por eso cada migración
// tiene que quitarlos) y TODAS las migraciones reales en orden.
import { readdirSync, readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const CARPETA = new URL('../../../migrations/', import.meta.url);

export async function abrirSupabase(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    grant usage on schema public to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
    alter default privileges in schema public grant all on functions to anon, authenticated, service_role;

    create schema auth;
    grant usage on schema auth to anon, authenticated, service_role;
    create table auth.users (
      id uuid primary key, email text, email_confirmed_at timestamptz, is_anonymous boolean default true,
      last_sign_in_at timestamptz, created_at timestamptz default now()
    );
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    create function auth.jwt() returns jsonb language sql stable as
      $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;

    create schema storage;
    grant usage on schema storage to anon, authenticated, service_role;
    create table storage.buckets (
      id text primary key, name text not null, public boolean default false,
      file_size_limit bigint, allowed_mime_types text[]
    );
    create table storage.objects (
      id uuid primary key default gen_random_uuid(),
      bucket_id text references storage.buckets (id),
      name text not null, owner uuid, created_at timestamptz default now(), metadata jsonb,
      unique (bucket_id, name)
    );
    alter table storage.objects enable row level security;
    grant select, insert, update, delete on storage.objects to anon, authenticated, service_role;
  `);
  const archivos = readdirSync(CARPETA)
    .filter((n) => n.endsWith('.sql'))
    .sort();
  for (const nombre of archivos) await db.exec(readFileSync(new URL(nombre, CARPETA), 'utf8'));
  return db;
}
