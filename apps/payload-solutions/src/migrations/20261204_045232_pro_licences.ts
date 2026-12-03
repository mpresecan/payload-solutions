import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_pro_licenses_plan" AS ENUM('alpha');
  CREATE TYPE "public"."enum_pro_licenses_status" AS ENUM('active', 'revoked');
  CREATE TYPE "public"."enum_pro_cli_requests_status" AS ENUM('pending', 'approved', 'used');
  CREATE TABLE "pro_licenses" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"user_id" integer NOT NULL,
  	"email" varchar,
  	"plan" "enum_pro_licenses_plan" DEFAULT 'alpha' NOT NULL,
  	"status" "enum_pro_licenses_status" DEFAULT 'active' NOT NULL,
  	"key" varchar NOT NULL,
  	"claimed_at" timestamp(3) with time zone NOT NULL,
  	"expires_at" timestamp(3) with time zone,
  	"last_used_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "pro_cli_requests" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"device_code_hash" varchar NOT NULL,
  	"user_code" varchar NOT NULL,
  	"status" "enum_pro_cli_requests_status" DEFAULT 'pending' NOT NULL,
  	"user_id" integer,
  	"client" varchar,
  	"expires_at" timestamp(3) with time zone NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "pro_licenses_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "pro_cli_requests_id" integer;
  ALTER TABLE "pro_licenses" ADD CONSTRAINT "pro_licenses_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pro_cli_requests" ADD CONSTRAINT "pro_cli_requests_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  CREATE UNIQUE INDEX "pro_licenses_user_idx" ON "pro_licenses" USING btree ("user_id");
  CREATE UNIQUE INDEX "pro_licenses_key_idx" ON "pro_licenses" USING btree ("key");
  CREATE INDEX "pro_licenses_updated_at_idx" ON "pro_licenses" USING btree ("updated_at");
  CREATE INDEX "pro_licenses_created_at_idx" ON "pro_licenses" USING btree ("created_at");
  CREATE UNIQUE INDEX "pro_cli_requests_device_code_hash_idx" ON "pro_cli_requests" USING btree ("device_code_hash");
  CREATE UNIQUE INDEX "pro_cli_requests_user_code_idx" ON "pro_cli_requests" USING btree ("user_code");
  CREATE INDEX "pro_cli_requests_user_idx" ON "pro_cli_requests" USING btree ("user_id");
  CREATE INDEX "pro_cli_requests_updated_at_idx" ON "pro_cli_requests" USING btree ("updated_at");
  CREATE INDEX "pro_cli_requests_created_at_idx" ON "pro_cli_requests" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_pro_licenses_fk" FOREIGN KEY ("pro_licenses_id") REFERENCES "public"."pro_licenses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_pro_cli_requests_fk" FOREIGN KEY ("pro_cli_requests_id") REFERENCES "public"."pro_cli_requests"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_pro_licenses_id_idx" ON "payload_locked_documents_rels" USING btree ("pro_licenses_id");
  CREATE INDEX "payload_locked_documents_rels_pro_cli_requests_id_idx" ON "payload_locked_documents_rels" USING btree ("pro_cli_requests_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "pro_licenses" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pro_cli_requests" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "pro_licenses" CASCADE;
  DROP TABLE "pro_cli_requests" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_pro_licenses_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_pro_cli_requests_fk";
  
  DROP INDEX "payload_locked_documents_rels_pro_licenses_id_idx";
  DROP INDEX "payload_locked_documents_rels_pro_cli_requests_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "pro_licenses_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "pro_cli_requests_id";
  DROP TYPE "public"."enum_pro_licenses_plan";
  DROP TYPE "public"."enum_pro_licenses_status";
  DROP TYPE "public"."enum_pro_cli_requests_status";`)
}
