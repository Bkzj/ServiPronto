CREATE TABLE "provider_selections" (
  "request_id" UUID PRIMARY KEY,
  "provider_id" UUID NOT NULL,
  "selected_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE ("request_id", "provider_id"),
  FOREIGN KEY ("request_id", "provider_id") REFERENCES "provider_interests" ("request_id", "provider_id")
    ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "provider_selections_provider_id_selected_at_request_id_idx"
  ON "provider_selections" ("provider_id", "selected_at", "request_id");
