-- 0006_planeacion · metas y sobres (E18), presupuestos (E19), patrimonio (E21, E22) y reglas de ingreso (E23) del
-- plan maestro (docs/04-DATOS.md §3.2, docs/05-MOTORES.md). Nada de esto toca el libro: apartar no mueve dinero.
-- Nunca se edita: los cambios van en una migración nueva.
CREATE TABLE apartado (
  id         TEXT PRIMARY KEY,
  tipo       TEXT NOT NULL CHECK (tipo IN ('meta','sobre')),
  nombre     TEXT NOT NULL CHECK (length(nombre) BETWEEN 1 AND 80),
  meta       INTEGER CHECK (meta > 0),                               -- centavos; solo en una meta
  desde      TEXT NOT NULL CHECK (length(desde) = 10),
  fecha_meta TEXT CHECK (length(fecha_meta) = 10 AND fecha_meta > desde),
  creado_en  INTEGER NOT NULL,
  archivado  INTEGER NOT NULL DEFAULT 0 CHECK (archivado IN (0,1)),
  CHECK ((tipo = 'meta') = (meta IS NOT NULL)),
  CHECK (tipo = 'meta' OR fecha_meta IS NULL)
);
--> statement-breakpoint
-- Entradas (+) y salidas (−) de un apartado. Solo se agregan: deshacer escribe el renglón contrario.
CREATE TABLE movimiento_apartado (
  id                 TEXT PRIMARY KEY,
  apartado_id        TEXT NOT NULL REFERENCES apartado(id),
  monto              INTEGER NOT NULL CHECK (monto <> 0),
  fecha              TEXT NOT NULL CHECK (length(fecha) = 10),
  creado_en          INTEGER NOT NULL,
  origen             TEXT NOT NULL CHECK (origen IN ('manual','voz','texto','regla','sistema')),
  clave_idempotencia TEXT NOT NULL UNIQUE,
  revierte_a         TEXT UNIQUE REFERENCES movimiento_apartado(id),
  transaccion_id     TEXT REFERENCES transaccion(id)                 -- el ingreso que disparó una regla
);
--> statement-breakpoint
CREATE INDEX movimiento_apartado_de ON movimiento_apartado(apartado_id, creado_en);
--> statement-breakpoint
CREATE TRIGGER movimiento_apartado_inmutable_u BEFORE UPDATE ON movimiento_apartado
BEGIN
  SELECT RAISE(ABORT, 'movimiento_apartado inmutable');
END;
--> statement-breakpoint
CREATE TRIGGER movimiento_apartado_inmutable_d BEFORE DELETE ON movimiento_apartado
BEGIN
  SELECT RAISE(ABORT, 'movimiento_apartado inmutable');
END;
--> statement-breakpoint
CREATE TABLE presupuesto (
  id        TEXT PRIMARY KEY,
  categoria TEXT NOT NULL,                                           -- slug, grupo ('comida') o 'todo'
  periodo   TEXT NOT NULL CHECK (periodo IN ('semanal','quincenal','mensual')),
  limite    INTEGER NOT NULL CHECK (limite > 0),
  creado_en INTEGER NOT NULL,
  activo    INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0,1))
);
--> statement-breakpoint
CREATE UNIQUE INDEX presupuesto_uno_activo ON presupuesto(categoria) WHERE activo = 1;
--> statement-breakpoint
-- Lo que se le suma o quita a un presupuesto solo en el periodo que empieza en `desde`.
CREATE TABLE ajuste_presupuesto (
  id                 TEXT PRIMARY KEY,
  presupuesto_id     TEXT NOT NULL REFERENCES presupuesto(id),
  desde              TEXT NOT NULL CHECK (length(desde) = 10),
  monto              INTEGER NOT NULL CHECK (monto <> 0),
  creado_en          INTEGER NOT NULL,
  clave_idempotencia TEXT NOT NULL UNIQUE,
  revierte_a         TEXT UNIQUE REFERENCES ajuste_presupuesto(id)
);
--> statement-breakpoint
CREATE TRIGGER ajuste_presupuesto_inmutable_u BEFORE UPDATE ON ajuste_presupuesto
BEGIN
  SELECT RAISE(ABORT, 'ajuste_presupuesto inmutable');
END;
--> statement-breakpoint
CREATE TRIGGER ajuste_presupuesto_inmutable_d BEFORE DELETE ON ajuste_presupuesto
BEGIN
  SELECT RAISE(ABORT, 'ajuste_presupuesto inmutable');
END;
--> statement-breakpoint
-- «Cada que me paguen, aparta el 20 %».
CREATE TABLE regla_ingreso (
  id          TEXT PRIMARY KEY,
  apartado_id TEXT NOT NULL REFERENCES apartado(id),
  accion      TEXT NOT NULL CHECK (accion IN ('porcentaje','monto')),
  valor       INTEGER NOT NULL CHECK (valor > 0),                    -- puntos base o centavos
  alcance     TEXT NOT NULL CHECK (alcance IN ('pago','todo')),      -- el ingreso principal o cualquiera
  desde       TEXT NOT NULL CHECK (length(desde) = 10),              -- no toca ingresos anteriores
  creado_en   INTEGER NOT NULL,
  estado      TEXT NOT NULL DEFAULT 'activa' CHECK (estado IN ('activa','pausada','borrada')),
  CHECK (accion = 'monto' OR valor <= 10000)
);
--> statement-breakpoint
-- Una regla corre a lo más una vez por ingreso.
CREATE TABLE ejecucion_regla (
  regla_id       TEXT NOT NULL REFERENCES regla_ingreso(id),
  transaccion_id TEXT NOT NULL REFERENCES transaccion(id),
  estado         TEXT NOT NULL CHECK (estado IN ('completa','parcial','sin_fondos','meta_cumplida')),
  pedido         INTEGER NOT NULL CHECK (pedido >= 0),
  movimiento_id  TEXT REFERENCES movimiento_apartado(id),
  ejecutada_en   INTEGER NOT NULL,
  PRIMARY KEY (regla_id, transaccion_id)
);
--> statement-breakpoint
-- Lo que tienes y debes fuera de tus cuentas (casa, auto, inversiones, préstamo del banco): valor que tú declaras.
CREATE TABLE partida_patrimonio (
  id            TEXT PRIMARY KEY,
  clase         TEXT NOT NULL CHECK (clase IN ('activo','deuda')),
  tipo          TEXT NOT NULL,
  nombre        TEXT NOT NULL CHECK (length(nombre) BETWEEN 1 AND 80),
  tasa_anual_bp INTEGER CHECK (tasa_anual_bp BETWEEN 0 AND 100000),
  pago_mensual  INTEGER CHECK (pago_mensual > 0),
  creado_en     INTEGER NOT NULL,
  archivada     INTEGER NOT NULL DEFAULT 0 CHECK (archivada IN (0,1)),
  CHECK (clase = 'deuda' OR (tasa_anual_bp IS NULL AND pago_mensual IS NULL))
);
--> statement-breakpoint
CREATE TABLE valuacion (
  id         TEXT PRIMARY KEY,
  partida_id TEXT NOT NULL REFERENCES partida_patrimonio(id),
  fecha      TEXT NOT NULL CHECK (length(fecha) = 10),
  monto      INTEGER NOT NULL CHECK (monto >= 0),
  creado_en  INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX valuacion_de ON valuacion(partida_id, creado_en);
