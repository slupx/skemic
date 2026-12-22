CREATE TABLE "frame_exports" (
	"public_id" text PRIMARY KEY NOT NULL,
	"project_id" uuid NOT NULL,
	"frame_node_id" text NOT NULL,
	"title" text NOT NULL,
	"svg_light" text NOT NULL,
	"svg_dark" text NOT NULL,
	"etag_light" text NOT NULL,
	"etag_dark" text NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "frame_exports" ADD CONSTRAINT "frame_exports_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;