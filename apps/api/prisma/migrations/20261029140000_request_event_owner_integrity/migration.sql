-- Cada evento debe pertenecer al cliente dueño de la solicitud.
CREATE UNIQUE INDEX "service_requests_id_client_id_key" ON "service_requests"("id", "client_id");
ALTER TABLE "service_request_events" DROP CONSTRAINT "service_request_events_request_id_fkey";
ALTER TABLE "service_request_events" ADD CONSTRAINT "service_request_events_request_id_actor_id_fkey"
  FOREIGN KEY ("request_id", "actor_id") REFERENCES "service_requests"("id", "client_id") ON DELETE RESTRICT ON UPDATE CASCADE;
