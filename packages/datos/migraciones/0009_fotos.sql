-- 0009_fotos · foto del ticket de un movimiento (ADR-021, docs/04-DATOS.md §3.2). Va dentro de la base cifrada, en
-- base64, y cuelga del movimiento original (`raiz_id`) como las notas. No toca el libro.
-- Nunca se edita: los cambios van en una migración nueva.
CREATE TABLE foto_movimiento (
  id        TEXT PRIMARY KEY,
  raiz_id   TEXT NOT NULL REFERENCES transaccion(id),
  jpeg      TEXT NOT NULL CHECK (length(jpeg) BETWEEN 4 AND 400000),   -- 300 KB en base64
  creada_en INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX foto_movimiento_raiz ON foto_movimiento(raiz_id);
