ALTER TABLE "knowledge_items" ADD COLUMN "pair_id" uuid DEFAULT gen_random_uuid();
--> statement-breakpoint
UPDATE "knowledge_items" SET "pair_id" = "id" WHERE "pair_id" IS NULL;
--> statement-breakpoint
ALTER TABLE "knowledge_items" ALTER COLUMN "pair_id" SET NOT NULL;
--> statement-breakpoint
CREATE INDEX "knowledge_items_tenant_pair_idx" ON "knowledge_items" ("tenant_id", "pair_id");
