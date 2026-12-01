ALTER TYPE "ServiceRequestStatus" ADD VALUE 'WITHDRAWN';
ALTER TABLE "service_requests" ADD COLUMN "withdrawn_at" TIMESTAMP(3);
CREATE TABLE "service_request_events" (
  "id" UUID NOT NULL,
  "request_id" UUID NOT NULL,
  "actor_id" UUID NOT NULL,
  "type" VARCHAR(30) NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "service_request_events_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "service_request_events_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "service_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "service_request_events_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "client_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "service_request_events_request_id_type_key" ON "service_request_events"("request_id", "type");
