CREATE TABLE "category_opportunity_authorization_events" (
  "id" UUID NOT NULL,
  "category_id" UUID NOT NULL,
  "admin_id" UUID NOT NULL,
  "previous_enabled" BOOLEAN NOT NULL,
  "enabled" BOOLEAN NOT NULL,
  "reason" VARCHAR(500),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "category_opportunity_authorization_events_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "category_opportunity_authorization_events_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "service_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "category_opportunity_authorization_events_admin_id_fkey" FOREIGN KEY ("admin_id") REFERENCES "admin_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "category_opportunity_authorization_events_category_id_created_at_idx" ON "category_opportunity_authorization_events"("category_id", "created_at");
