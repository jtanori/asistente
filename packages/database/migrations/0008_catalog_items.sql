CREATE TABLE "catalog_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
	"name" text NOT NULL,
	"description" text,
	"category" text DEFAULT 'general' NOT NULL,
	"price_cents" integer,
	"currency" varchar(3) DEFAULT 'MXN' NOT NULL,
	"available" boolean DEFAULT true NOT NULL,
	"service_period" text,
	"dietary_tags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"allergens" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"allergens_reviewed" boolean DEFAULT false NOT NULL,
	"seasonal_until" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "catalog_items_tenant_category_idx" ON "catalog_items" ("tenant_id", "category");
