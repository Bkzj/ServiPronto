CREATE TABLE "provider_favorites" (
  "client_id" UUID NOT NULL,
  "provider_id" UUID NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "provider_favorites_pkey" PRIMARY KEY ("client_id", "provider_id"),
  CONSTRAINT "provider_favorites_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "client_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "provider_favorites_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "provider_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "provider_favorites_client_id_created_at_provider_id_idx" ON "provider_favorites"("client_id", "created_at", "provider_id");
