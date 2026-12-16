CREATE TABLE "channel_styles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" text NOT NULL,
	"name" text NOT NULL,
	"voice" text NOT NULL,
	"speech_model" text NOT NULL,
	"image_model" text NOT NULL,
	"art_style" text NOT NULL,
	"caption_style" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shorts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" text NOT NULL,
	"user_id" text NOT NULL,
	"topic" text NOT NULL,
	"angle" text DEFAULT '' NOT NULL,
	"seconds" integer NOT NULL,
	"voice" text NOT NULL,
	"speech_model" text NOT NULL,
	"image_model" text NOT NULL,
	"art_style" text NOT NULL,
	"caption_style" text NOT NULL,
	"script" jsonb,
	"script_generation_id" uuid,
	"render_generation_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "channel_styles_org_idx" ON "channel_styles" USING btree ("org_id","created_at");--> statement-breakpoint
CREATE INDEX "shorts_org_created_idx" ON "shorts" USING btree ("org_id","created_at");