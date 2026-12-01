CREATE TABLE "saved_addresses" (
    "id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "label" VARCHAR(80) NOT NULL,
    "street" VARCHAR(120) NOT NULL,
    "number" VARCHAR(120) NOT NULL,
    "city" VARCHAR(120) NOT NULL,
    "instructions" VARCHAR(500),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "saved_addresses_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "saved_addresses_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "client_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "saved_addresses_client_id_created_at_idx" ON "saved_addresses"("client_id", "created_at");
