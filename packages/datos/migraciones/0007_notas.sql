-- 0007_notas · notas y etiquetas de un movimiento (plan maestro, docs/04-DATOS.md §3.2). Se guardan con el id del
-- movimiento original (`raiz_id`): así siguen puestas aunque se corrija. No tocan el libro.
-- Nunca se edita: los cambios van en una migración nueva.
CREATE TABLE nota_movimiento (
  raiz_id        TEXT PRIMARY KEY REFERENCES transaccion(id),
  nota           TEXT NOT NULL CHECK (length(nota) BETWEEN 1 AND 500),
  actualizada_en INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE etiqueta_movimiento (
  raiz_id   TEXT NOT NULL REFERENCES transaccion(id),
  etiqueta  TEXT NOT NULL CHECK (length(etiqueta) BETWEEN 1 AND 30),   -- en minúsculas
  creada_en INTEGER NOT NULL,
  PRIMARY KEY (raiz_id, etiqueta)
);
--> statement-breakpoint
CREATE INDEX etiqueta_movimiento_por ON etiqueta_movimiento(etiqueta);
--> statement-breakpoint
-- Para ir de un movimiento a la versión que lo corrigió sin recorrer todo el libro.
CREATE INDEX transaccion_reemplaza ON transaccion(reemplaza_a) WHERE reemplaza_a IS NOT NULL;
