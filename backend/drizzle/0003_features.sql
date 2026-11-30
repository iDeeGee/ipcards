-- Идемпотентная миграция возможностей IPcards.
-- ВАЖНО: базовые миграции 0000-0002 не применяются (схема создана вручную),
-- поэтому применяйте этот файл через psql, а не `drizzle-kit migrate`.
-- Дублирует backend/src/db/upgrade.sql.

ALTER TYPE "public"."card_type" ADD VALUE IF NOT EXISTS 'dhcp_range';

CREATE TABLE IF NOT EXISTS "settings" (
	"key" varchar(100) PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);

ALTER TABLE "card_sip_lines" ALTER COLUMN "lines_count" SET DEFAULT 1;
ALTER TABLE "card_sip_lines" ALTER COLUMN "lines_count" DROP NOT NULL;
ALTER TABLE "card_dhcp_ranges" ADD COLUMN IF NOT EXISTS "gateway" varchar(45);
ALTER TABLE "card_dhcp_ranges" ADD COLUMN IF NOT EXISTS "dns_server" varchar(255);
ALTER TABLE "card_dhcp_ranges" ADD COLUMN IF NOT EXISTS "lease_time" integer;
ALTER TABLE "card_ports" ADD COLUMN IF NOT EXISTS "vlan" integer;
ALTER TABLE "card_ports" ADD COLUMN IF NOT EXISTS "status" varchar(20);
ALTER TABLE "card_ports" ADD COLUMN IF NOT EXISTS "description" text;
ALTER TABLE "card_sip_lines" ADD COLUMN IF NOT EXISTS "sip_server" varchar(255);
ALTER TABLE "card_sip_lines" ADD COLUMN IF NOT EXISTS "sip_port" integer DEFAULT 5060;
ALTER TABLE "card_sip_lines" ADD COLUMN IF NOT EXISTS "extension" varchar(50);
ALTER TABLE "card_sip_lines" ADD COLUMN IF NOT EXISTS "registration_status" varchar(30) DEFAULT 'registered';
ALTER TABLE "cards" ADD COLUMN IF NOT EXISTS "excluded_ips" jsonb;
ALTER TABLE "cards" ADD COLUMN IF NOT EXISTS "custom_fields" jsonb;
