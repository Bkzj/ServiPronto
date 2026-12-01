-- Permitir altas no implica permitir la difusión de solicitudes de la categoría.
ALTER TABLE "service_categories" ADD COLUMN "opportunities_enabled" BOOLEAN NOT NULL DEFAULT false;
