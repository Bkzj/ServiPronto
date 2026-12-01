CREATE TYPE "RequestTiming" AS ENUM ('URGENT', 'SCHEDULED');
CREATE TYPE "RequestModality" AS ENUM ('AT_HOME', 'ONLINE');
CREATE TYPE "ServiceRequestStatus" AS ENUM ('SUBMITTED');
CREATE TABLE "service_requests" (
  "id" UUID NOT NULL, "client_id" UUID NOT NULL, "category_id" UUID NOT NULL,
  "status" "ServiceRequestStatus" NOT NULL DEFAULT 'SUBMITTED',
  "description" VARCHAR(2000) NOT NULL, "timing" "RequestTiming" NOT NULL,
  "modality" "RequestModality" NOT NULL, "scheduled_start" TIMESTAMP(3),
  "scheduled_end" TIMESTAMP(3), "time_zone" VARCHAR(100), "address" JSONB,
  "arrival_instructions" VARCHAR(500), "recipient_name" VARCHAR(120),
  "recipient_contact" VARCHAR(120), "idempotency_key" UUID NOT NULL,
  "request_hash" VARCHAR(64) NOT NULL, "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "service_requests_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "service_requests_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "client_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "service_requests_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "service_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "service_requests_client_id_idempotency_key_key" ON "service_requests"("client_id", "idempotency_key");
CREATE INDEX "service_requests_client_id_created_at_id_idx" ON "service_requests"("client_id", "created_at", "id");
