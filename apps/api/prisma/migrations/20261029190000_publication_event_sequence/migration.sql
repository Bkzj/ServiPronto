-- El orden físico de eventos históricos no demuestra su orden causal.
-- Si ya existen eventos, se requiere una migración de datos revisada.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM "request_publication_events") THEN
    RAISE EXCEPTION 'No se puede inferir el orden causal de eventos históricos';
  END IF;
END $$;
-- El bloqueo de la solicitud serializa escrituras nuevas; la secuencia conserva ese orden.
ALTER TABLE "request_publication_events" ADD COLUMN "sequence" BIGSERIAL;
CREATE UNIQUE INDEX "request_publication_events_sequence_key" ON "request_publication_events"("sequence");
