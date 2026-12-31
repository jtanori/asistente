CREATE TYPE "public"."knowledge_gap_disposition_status" AS ENUM('resolved', 'dismissed', 'linked');--> statement-breakpoint
CREATE TABLE "knowledge_gap_dispositions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"gap_key" text NOT NULL,
	"locale" varchar(2),
	"status" "knowledge_gap_disposition_status" NOT NULL,
	"knowledge_item_id" uuid,
	"resolved_by" uuid,
	"resolved_at" timestamp DEFAULT now() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "knowledge_gap_dispositions" ADD CONSTRAINT "knowledge_gap_dispositions_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "knowledge_gap_dispositions" ADD CONSTRAINT "knowledge_gap_dispositions_knowledge_item_id_knowledge_items_id_fk" FOREIGN KEY ("knowledge_item_id") REFERENCES "public"."knowledge_items"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "knowledge_gap_dispositions_tenant_gap_unique" ON "knowledge_gap_dispositions" USING btree ("tenant_id","gap_key");--> statement-breakpoint
CREATE INDEX "knowledge_gap_dispositions_tenant_status_resolved_idx" ON "knowledge_gap_dispositions" USING btree ("tenant_id","status","resolved_at");