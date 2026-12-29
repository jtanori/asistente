ALTER TABLE "leads" ADD COLUMN "reservation" jsonb DEFAULT '{}'::jsonb NOT NULL;
--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "status_history" jsonb DEFAULT '[]'::jsonb NOT NULL;
