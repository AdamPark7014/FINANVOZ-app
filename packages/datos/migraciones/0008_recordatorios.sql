-- 0008_recordatorios · «recuérdame el 15 pagar el seguro» (plan maestro, docs/04-DATOS.md §3.2). No tocan el libro.
-- Nunca se edita: los cambios van en una migración nueva.
CREATE TABLE recordatorio (
  id        TEXT PRIMARY KEY,
  texto     TEXT NOT NULL CHECK (length(texto) BETWEEN 1 AND 120),
  regla     TEXT NOT NULL,                              -- JSON de E3.1; una sola vez = {"tipo":"unica","fecha":…}
  estado    TEXT NOT NULL DEFAULT 'activa' CHECK (estado IN ('activa','pausada','borrada')),
  creado_en INTEGER NOT NULL
);
