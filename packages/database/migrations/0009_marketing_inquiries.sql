CREATE TYPE "public"."marketing_inquiry_status" AS ENUM('new', 'contacted', 'closed');--> statement-breakpoint
CREATE TABLE "marketing_inquiries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"locale" varchar(2) DEFAULT 'es' NOT NULL,
	"name" text NOT NULL,
	"business_name" text NOT NULL,
	"email" text NOT NULL,
	"phone" text,
	"industry" text NOT NULL,
	"message" text NOT NULL,
	"source_path" text,
	"status" "marketing_inquiry_status" DEFAULT 'new' NOT NULL,
	"consent_at" timestamp DEFAULT now() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "marketing_inquiries_status_created_idx" ON "marketing_inquiries" USING btree ("status","created_at");
