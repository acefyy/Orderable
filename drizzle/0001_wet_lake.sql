ALTER TABLE "monitored_chats" ALTER COLUMN "is_monitored" SET DEFAULT true;--> statement-breakpoint
ALTER TABLE "monitored_chats" ADD COLUMN "last_message_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "monitored_chats" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "whatsapp_sessions" ADD COLUMN "display_name" text;--> statement-breakpoint
ALTER TABLE "whatsapp_sessions" ADD COLUMN "qr_code" text;--> statement-breakpoint
ALTER TABLE "whatsapp_sessions" ADD COLUMN "pairing_code" text;--> statement-breakpoint
ALTER TABLE "whatsapp_sessions" ADD COLUMN "last_error" text;--> statement-breakpoint
ALTER TABLE "whatsapp_sessions" ADD COLUMN "auto_monitor_new_chats" boolean DEFAULT true NOT NULL;