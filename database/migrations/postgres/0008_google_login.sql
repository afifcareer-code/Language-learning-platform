ALTER TABLE "accounts" ADD COLUMN "google_id" text;--> statement-breakpoint
CREATE UNIQUE INDEX "accounts_google" ON "accounts" USING btree ("google_id");