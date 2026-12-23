CREATE TYPE "public"."legal_status" AS ENUM('draft', 'approved');--> statement-breakpoint
CREATE TYPE "public"."platform_role" AS ENUM('admin', 'legal');--> statement-breakpoint
CREATE TABLE "legal_content" (
	"id" text PRIMARY KEY DEFAULT 'default' NOT NULL,
	"content" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"status" "legal_status" DEFAULT 'draft' NOT NULL,
	"approval_mode" text,
	"approved_at" timestamp,
	"approved_by" uuid,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"updated_by" uuid
);
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "platform_role" "platform_role";