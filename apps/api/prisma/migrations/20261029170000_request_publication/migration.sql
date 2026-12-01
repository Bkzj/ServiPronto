ALTER TABLE "service_requests" ADD COLUMN "published" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "consent_version" VARCHAR(40), ADD COLUMN "consent_at" TIMESTAMP(3);
CREATE TABLE "request_publication_events" (
  "id" UUID NOT NULL,
  "request_id" UUID NOT NULL,
  "client_id" UUID NOT NULL,
  "kind" VARCHAR(12) NOT NULL,
  "version" VARCHAR(40) NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "request_publication_events_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "request_publication_events_request_id_client_id_fkey" FOREIGN KEY ("request_id", "client_id") REFERENCES "service_requests"("id", "client_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "request_publication_events_request_id_created_at_idx" ON "request_publication_events"("request_id", "created_at");
CREATE TABLE "provider_interests" (
  "id" UUID NOT NULL, "request_id" UUID NOT NULL, "provider_id" UUID NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "provider_interests_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "provider_interests_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "service_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "provider_interests_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "provider_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "provider_interests_request_id_provider_id_key" ON "provider_interests"("request_id", "provider_id");
