import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * payload.solutions becomes a Payload Stack instance: Better Auth (via payload-auth) replaces
 * Payload's native auth, and organizations, subscriptions, transactional emails and the action
 * scheduler get their tables.
 *
 * The schema statements are generated. Three hand-written steps carry the existing editors across,
 * and are no-ops on an empty database:
 *   1. Better Auth requires a name: users without one get the local part of their address.
 *   2. Every existing user was a site editor, so each gets the `admin` role and a verified email.
 *   3. Each password moves to a Better Auth `credential` account as `payload:<salt>:<hash>`, which
 *      src/lib/auth/legacy-password.ts knows how to verify — nobody has to reset a password.
 * Payload's own sessions (users_sessions) are dropped: everyone signs in once more.
 */
export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  UPDATE "users" SET "name" = split_part("email", '@', 1) WHERE "name" IS NULL OR btrim("name") = '';

   CREATE TYPE "public"."enum_users_role" AS ENUM('admin', 'user');
  CREATE TYPE "public"."enum_admin_invitations_role" AS ENUM('admin', 'user');
  CREATE TYPE "public"."enum_transactional_emails_audience" AS ENUM('user', 'admin', 'custom');
  CREATE TYPE "public"."enum_transactional_emails_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__transactional_emails_v_version_audience" AS ENUM('user', 'admin', 'custom');
  CREATE TYPE "public"."enum__transactional_emails_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_email_log_status" AS ENUM('sent', 'failed', 'skipped', 'queued');
  CREATE TYPE "public"."enum_scheduled_actions_status" AS ENUM('pending', 'running', 'complete', 'failed', 'canceled');
  CREATE TYPE "public"."enum_scheduled_actions_repeat" AS ENUM('once', 'interval', 'cron');
  CREATE TYPE "public"."enum_scheduled_actions_last_outcome" AS ENUM('completed', 'failed', 'timeout', 'lost', 'skipped');
  CREATE TYPE "public"."enum_scheduled_actions_failure_reason" AS ENUM('error', 'timeout', 'lost', 'permanent', 'handler-missing', 'args-invalid');
  CREATE TYPE "public"."enum_scheduled_actions_source" AS ENUM('code', 'admin', 'series');
  CREATE TYPE "public"."enum_scheduled_action_logs_event" AS ENUM('scheduled', 'dispatched', 'started', 'completed', 'skipped', 'failed', 'retry', 'timeout', 'lost', 'canceled', 'rescheduled', 'rearmed', 'note');
  CREATE TYPE "public"."enum_scheduled_action_logs_level" AS ENUM('info', 'warn', 'error');
  ALTER TYPE "public"."enum_payload_jobs_log_task_slug" ADD VALUE 'scheduler-run';
  ALTER TYPE "public"."enum_payload_jobs_log_task_slug" ADD VALUE 'scheduler-tick';
  ALTER TYPE "public"."enum_payload_jobs_task_slug" ADD VALUE 'scheduler-run';
  ALTER TYPE "public"."enum_payload_jobs_task_slug" ADD VALUE 'scheduler-tick';
  CREATE TABLE "users_role" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_users_role",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "users_tenants" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"tenant_id" integer NOT NULL,
  	"role" varchar
  );
  
  CREATE TABLE "sessions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"expires_at" timestamp(3) with time zone NOT NULL,
  	"token" varchar NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"ip_address" varchar,
  	"user_agent" varchar,
  	"user_id" integer NOT NULL,
  	"impersonated_by_id" integer,
  	"active_organization_id" integer
  );
  
  CREATE TABLE "accounts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"issuer" varchar NOT NULL,
  	"account_id" varchar NOT NULL,
  	"provider_id" varchar NOT NULL,
  	"user_id" integer NOT NULL,
  	"access_token" varchar,
  	"refresh_token" varchar,
  	"id_token" varchar,
  	"access_token_expires_at" timestamp(3) with time zone,
  	"refresh_token_expires_at" timestamp(3) with time zone,
  	"scope" varchar,
  	"password" varchar,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "verifications" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"identifier" varchar NOT NULL,
  	"value" varchar NOT NULL,
  	"expires_at" timestamp(3) with time zone NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "api_keys" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"config_id" varchar NOT NULL,
  	"name" varchar,
  	"start" varchar,
  	"reference_id" varchar NOT NULL,
  	"prefix" varchar,
  	"key" varchar NOT NULL,
  	"refill_interval" numeric,
  	"refill_amount" numeric,
  	"last_refill_at" timestamp(3) with time zone,
  	"enabled" boolean DEFAULT true,
  	"rate_limit_enabled" boolean DEFAULT true,
  	"rate_limit_time_window" numeric,
  	"rate_limit_max" numeric,
  	"request_count" numeric,
  	"remaining" numeric,
  	"last_request" timestamp(3) with time zone,
  	"expires_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"permissions" varchar,
  	"metadata" varchar
  );
  
  CREATE TABLE "two_factors" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"secret" varchar NOT NULL,
  	"backup_codes" varchar NOT NULL,
  	"user_id" integer NOT NULL,
  	"verified" boolean,
  	"failed_verification_count" numeric,
  	"locked_until" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "passkeys" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"public_key" varchar NOT NULL,
  	"user_id" integer NOT NULL,
  	"credential_id" varchar NOT NULL,
  	"counter" numeric NOT NULL,
  	"device_type" varchar NOT NULL,
  	"backed_up" boolean DEFAULT false NOT NULL,
  	"transports" varchar NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"aaguid" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "organizations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"onboarded_at" timestamp(3) with time zone,
  	"name" varchar NOT NULL,
  	"slug" varchar NOT NULL,
  	"logo" varchar,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"metadata" varchar,
  	"stripe_customer_id" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "members" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"organization_id" integer NOT NULL,
  	"user_id" integer NOT NULL,
  	"role" varchar DEFAULT 'member' NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "invitations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"organization_id" integer NOT NULL,
  	"email" varchar NOT NULL,
  	"role" varchar,
  	"status" varchar DEFAULT 'pending' NOT NULL,
  	"expires_at" timestamp(3) with time zone NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"inviter_id" integer NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "subscriptions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"plan" varchar NOT NULL,
  	"reference_id" varchar NOT NULL,
  	"stripe_customer_id" varchar,
  	"stripe_subscription_id" varchar,
  	"status" varchar,
  	"period_start" timestamp(3) with time zone,
  	"period_end" timestamp(3) with time zone,
  	"trial_start" timestamp(3) with time zone,
  	"trial_end" timestamp(3) with time zone,
  	"cancel_at_period_end" boolean,
  	"cancel_at" timestamp(3) with time zone,
  	"canceled_at" timestamp(3) with time zone,
  	"ended_at" timestamp(3) with time zone,
  	"seats" numeric,
  	"billing_interval" varchar,
  	"stripe_schedule_id" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "admin_invitations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"role" "enum_admin_invitations_role" DEFAULT 'admin' NOT NULL,
  	"token" varchar NOT NULL,
  	"expires_at" timestamp(3) with time zone NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "transactional_emails_recipients_to" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"email" varchar
  );
  
  CREATE TABLE "transactional_emails_recipients_cc" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"email" varchar
  );
  
  CREATE TABLE "transactional_emails_recipients_bcc" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"email" varchar
  );
  
  CREATE TABLE "transactional_emails" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"subject" varchar,
  	"preheader" varchar,
  	"body" jsonb,
  	"recipients_reply_to" varchar,
  	"sample_input" jsonb,
  	"enabled" boolean DEFAULT true,
  	"key" varchar,
  	"label" varchar,
  	"description" varchar,
  	"trigger" varchar,
  	"group" varchar,
  	"audience" "enum_transactional_emails_audience",
  	"required" boolean,
  	"in_use" boolean DEFAULT true,
  	"variables" jsonb,
  	"definition_hash" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_transactional_emails_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "_transactional_emails_v_version_recipients_to" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"email" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_transactional_emails_v_version_recipients_cc" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"email" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_transactional_emails_v_version_recipients_bcc" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"email" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_transactional_emails_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_subject" varchar,
  	"version_preheader" varchar,
  	"version_body" jsonb,
  	"version_recipients_reply_to" varchar,
  	"version_sample_input" jsonb,
  	"version_enabled" boolean DEFAULT true,
  	"version_key" varchar,
  	"version_label" varchar,
  	"version_description" varchar,
  	"version_trigger" varchar,
  	"version_group" varchar,
  	"version_audience" "enum__transactional_emails_v_version_audience",
  	"version_required" boolean,
  	"version_in_use" boolean DEFAULT true,
  	"version_variables" jsonb,
  	"version_definition_hash" varchar,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__transactional_emails_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "email_log" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"status" "enum_email_log_status" NOT NULL,
  	"to" varchar,
  	"cc" varchar,
  	"bcc" varchar,
  	"subject" varchar,
  	"reason" varchar,
  	"error" varchar,
  	"message_id" varchar,
  	"locale" varchar,
  	"is_test" boolean DEFAULT false,
  	"duration_ms" numeric,
  	"sent_at" timestamp(3) with time zone NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "scheduled_actions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"hook" varchar NOT NULL,
  	"status" "enum_scheduled_actions_status" DEFAULT 'pending' NOT NULL,
  	"repeat" "enum_scheduled_actions_repeat" DEFAULT 'once' NOT NULL,
  	"interval" numeric,
  	"cron" varchar,
  	"tz" varchar,
  	"schedule_at" timestamp(3) with time zone,
  	"args" jsonb,
  	"attempts" numeric DEFAULT 0,
  	"last_outcome" "enum_scheduled_actions_last_outcome",
  	"group" varchar DEFAULT 'default',
  	"priority" numeric DEFAULT 10,
  	"queue" varchar DEFAULT 'default',
  	"unique" boolean DEFAULT false,
  	"args_hash" varchar,
  	"unique_key" varchar,
  	"series_key" varchar,
  	"max_attempts" numeric DEFAULT 4,
  	"run_count" numeric DEFAULT 0,
  	"consecutive_failures" numeric DEFAULT 0,
  	"last_attempt_at" timestamp(3) with time zone,
  	"completed_at" timestamp(3) with time zone,
  	"last_duration_ms" numeric,
  	"failure_reason" "enum_scheduled_actions_failure_reason",
  	"error_message" varchar,
  	"error_stack" varchar,
  	"note" varchar,
  	"claim_token" varchar,
  	"claimed_until" timestamp(3) with time zone,
  	"job_id" varchar,
  	"stop_after_current" boolean DEFAULT false,
  	"source" "enum_scheduled_actions_source" DEFAULT 'code',
  	"created_by" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "scheduled_action_logs" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"action_id" integer NOT NULL,
  	"event" "enum_scheduled_action_logs_event" NOT NULL,
  	"level" "enum_scheduled_action_logs_level" DEFAULT 'info' NOT NULL,
  	"message" varchar NOT NULL,
  	"attempt" numeric,
  	"duration_ms" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "email_settings_admin_recipients" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"email" varchar NOT NULL
  );
  
  CREATE TABLE "email_settings" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"from_name" varchar,
  	"from_address" varchar,
  	"reply_to" varchar,
  	"test_recipient" varchar,
  	"site_name" varchar,
  	"site_url" varchar,
  	"footer" jsonb,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "scheduler_status" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"last_tick_at" timestamp(3) with time zone,
  	"last_sweep_at" timestamp(3) with time zone,
  	"last_purge_at" timestamp(3) with time zone,
  	"last_run" jsonb,
  	"run_lock_token" varchar,
  	"run_lock_until" timestamp(3) with time zone,
  	"run_lock_user" varchar,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "payload_jobs_stats" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"stats" jsonb,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "users_sessions" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "users_sessions" CASCADE;
  ALTER TABLE "users" ALTER COLUMN "name" SET NOT NULL;
  ALTER TABLE "consent_settings" ALTER COLUMN "recording_mode" SET DEFAULT 'linked';
  ALTER TABLE "users" ADD COLUMN "onboarded_at" timestamp(3) with time zone;
  ALTER TABLE "users" ADD COLUMN "email_verified" boolean DEFAULT false NOT NULL;
  ALTER TABLE "users" ADD COLUMN "image" varchar;
  ALTER TABLE "users" ADD COLUMN "banned" boolean DEFAULT false;
  ALTER TABLE "users" ADD COLUMN "ban_reason" varchar;
  ALTER TABLE "users" ADD COLUMN "ban_expires" timestamp(3) with time zone;
  ALTER TABLE "users" ADD COLUMN "two_factor_enabled" boolean DEFAULT false;
  ALTER TABLE "users" ADD COLUMN "stripe_customer_id" varchar;
  ALTER TABLE "payload_jobs" ADD COLUMN "meta" jsonb;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "sessions_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "accounts_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "verifications_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "api_keys_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "two_factors_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "passkeys_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "organizations_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "members_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "invitations_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "subscriptions_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "admin_invitations_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "transactional_emails_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "email_log_id" integer;
  ALTER TABLE "users_role" ADD CONSTRAINT "users_role_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_tenants" ADD CONSTRAINT "users_tenants_tenant_id_organizations_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "users_tenants" ADD CONSTRAINT "users_tenants_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "sessions" ADD CONSTRAINT "sessions_impersonated_by_id_users_id_fk" FOREIGN KEY ("impersonated_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "sessions" ADD CONSTRAINT "sessions_active_organization_id_organizations_id_fk" FOREIGN KEY ("active_organization_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "accounts" ADD CONSTRAINT "accounts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "two_factors" ADD CONSTRAINT "two_factors_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "passkeys" ADD CONSTRAINT "passkeys_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "members" ADD CONSTRAINT "members_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "members" ADD CONSTRAINT "members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "invitations" ADD CONSTRAINT "invitations_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "invitations" ADD CONSTRAINT "invitations_inviter_id_users_id_fk" FOREIGN KEY ("inviter_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "transactional_emails_recipients_to" ADD CONSTRAINT "transactional_emails_recipients_to_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."transactional_emails"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "transactional_emails_recipients_cc" ADD CONSTRAINT "transactional_emails_recipients_cc_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."transactional_emails"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "transactional_emails_recipients_bcc" ADD CONSTRAINT "transactional_emails_recipients_bcc_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."transactional_emails"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_transactional_emails_v_version_recipients_to" ADD CONSTRAINT "_transactional_emails_v_version_recipients_to_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_transactional_emails_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_transactional_emails_v_version_recipients_cc" ADD CONSTRAINT "_transactional_emails_v_version_recipients_cc_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_transactional_emails_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_transactional_emails_v_version_recipients_bcc" ADD CONSTRAINT "_transactional_emails_v_version_recipients_bcc_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_transactional_emails_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_transactional_emails_v" ADD CONSTRAINT "_transactional_emails_v_parent_id_transactional_emails_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."transactional_emails"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "scheduled_action_logs" ADD CONSTRAINT "scheduled_action_logs_action_id_scheduled_actions_id_fk" FOREIGN KEY ("action_id") REFERENCES "public"."scheduled_actions"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "email_settings_admin_recipients" ADD CONSTRAINT "email_settings_admin_recipients_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."email_settings"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "users_role_order_idx" ON "users_role" USING btree ("order");
  CREATE INDEX "users_role_parent_idx" ON "users_role" USING btree ("parent_id");
  CREATE INDEX "users_tenants_order_idx" ON "users_tenants" USING btree ("_order");
  CREATE INDEX "users_tenants_parent_id_idx" ON "users_tenants" USING btree ("_parent_id");
  CREATE INDEX "users_tenants_tenant_idx" ON "users_tenants" USING btree ("tenant_id");
  CREATE UNIQUE INDEX "sessions_token_idx" ON "sessions" USING btree ("token");
  CREATE INDEX "sessions_created_at_idx" ON "sessions" USING btree ("created_at");
  CREATE INDEX "sessions_updated_at_idx" ON "sessions" USING btree ("updated_at");
  CREATE INDEX "sessions_user_idx" ON "sessions" USING btree ("user_id");
  CREATE INDEX "sessions_impersonated_by_idx" ON "sessions" USING btree ("impersonated_by_id");
  CREATE INDEX "sessions_active_organization_idx" ON "sessions" USING btree ("active_organization_id");
  CREATE INDEX "accounts_account_id_idx" ON "accounts" USING btree ("account_id");
  CREATE INDEX "accounts_user_idx" ON "accounts" USING btree ("user_id");
  CREATE INDEX "accounts_created_at_idx" ON "accounts" USING btree ("created_at");
  CREATE INDEX "accounts_updated_at_idx" ON "accounts" USING btree ("updated_at");
  CREATE INDEX "verifications_identifier_idx" ON "verifications" USING btree ("identifier");
  CREATE INDEX "verifications_created_at_idx" ON "verifications" USING btree ("created_at");
  CREATE INDEX "verifications_updated_at_idx" ON "verifications" USING btree ("updated_at");
  CREATE INDEX "api_keys_created_at_idx" ON "api_keys" USING btree ("created_at");
  CREATE INDEX "api_keys_updated_at_idx" ON "api_keys" USING btree ("updated_at");
  CREATE INDEX "two_factors_secret_idx" ON "two_factors" USING btree ("secret");
  CREATE INDEX "two_factors_user_idx" ON "two_factors" USING btree ("user_id");
  CREATE INDEX "two_factors_updated_at_idx" ON "two_factors" USING btree ("updated_at");
  CREATE INDEX "two_factors_created_at_idx" ON "two_factors" USING btree ("created_at");
  CREATE INDEX "passkeys_public_key_idx" ON "passkeys" USING btree ("public_key");
  CREATE INDEX "passkeys_user_idx" ON "passkeys" USING btree ("user_id");
  CREATE INDEX "passkeys_updated_at_idx" ON "passkeys" USING btree ("updated_at");
  CREATE UNIQUE INDEX "organizations_slug_idx" ON "organizations" USING btree ("slug");
  CREATE INDEX "organizations_updated_at_idx" ON "organizations" USING btree ("updated_at");
  CREATE INDEX "members_organization_idx" ON "members" USING btree ("organization_id");
  CREATE INDEX "members_user_idx" ON "members" USING btree ("user_id");
  CREATE INDEX "members_updated_at_idx" ON "members" USING btree ("updated_at");
  CREATE INDEX "invitations_organization_idx" ON "invitations" USING btree ("organization_id");
  CREATE INDEX "invitations_email_idx" ON "invitations" USING btree ("email");
  CREATE INDEX "invitations_inviter_idx" ON "invitations" USING btree ("inviter_id");
  CREATE INDEX "invitations_updated_at_idx" ON "invitations" USING btree ("updated_at");
  CREATE INDEX "subscriptions_plan_idx" ON "subscriptions" USING btree ("plan");
  CREATE INDEX "subscriptions_reference_id_idx" ON "subscriptions" USING btree ("reference_id");
  CREATE INDEX "subscriptions_stripe_customer_id_idx" ON "subscriptions" USING btree ("stripe_customer_id");
  CREATE INDEX "subscriptions_stripe_subscription_id_idx" ON "subscriptions" USING btree ("stripe_subscription_id");
  CREATE INDEX "subscriptions_status_idx" ON "subscriptions" USING btree ("status");
  CREATE INDEX "subscriptions_updated_at_idx" ON "subscriptions" USING btree ("updated_at");
  CREATE INDEX "subscriptions_created_at_idx" ON "subscriptions" USING btree ("created_at");
  CREATE INDEX "admin_invitations_token_idx" ON "admin_invitations" USING btree ("token");
  CREATE INDEX "admin_invitations_updated_at_idx" ON "admin_invitations" USING btree ("updated_at");
  CREATE INDEX "admin_invitations_created_at_idx" ON "admin_invitations" USING btree ("created_at");
  CREATE INDEX "transactional_emails_recipients_to_order_idx" ON "transactional_emails_recipients_to" USING btree ("_order");
  CREATE INDEX "transactional_emails_recipients_to_parent_id_idx" ON "transactional_emails_recipients_to" USING btree ("_parent_id");
  CREATE INDEX "transactional_emails_recipients_cc_order_idx" ON "transactional_emails_recipients_cc" USING btree ("_order");
  CREATE INDEX "transactional_emails_recipients_cc_parent_id_idx" ON "transactional_emails_recipients_cc" USING btree ("_parent_id");
  CREATE INDEX "transactional_emails_recipients_bcc_order_idx" ON "transactional_emails_recipients_bcc" USING btree ("_order");
  CREATE INDEX "transactional_emails_recipients_bcc_parent_id_idx" ON "transactional_emails_recipients_bcc" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "transactional_emails_key_idx" ON "transactional_emails" USING btree ("key");
  CREATE INDEX "transactional_emails_group_idx" ON "transactional_emails" USING btree ("group");
  CREATE INDEX "transactional_emails_in_use_idx" ON "transactional_emails" USING btree ("in_use");
  CREATE INDEX "transactional_emails_updated_at_idx" ON "transactional_emails" USING btree ("updated_at");
  CREATE INDEX "transactional_emails_created_at_idx" ON "transactional_emails" USING btree ("created_at");
  CREATE INDEX "transactional_emails__status_idx" ON "transactional_emails" USING btree ("_status");
  CREATE INDEX "_transactional_emails_v_version_recipients_to_order_idx" ON "_transactional_emails_v_version_recipients_to" USING btree ("_order");
  CREATE INDEX "_transactional_emails_v_version_recipients_to_parent_id_idx" ON "_transactional_emails_v_version_recipients_to" USING btree ("_parent_id");
  CREATE INDEX "_transactional_emails_v_version_recipients_cc_order_idx" ON "_transactional_emails_v_version_recipients_cc" USING btree ("_order");
  CREATE INDEX "_transactional_emails_v_version_recipients_cc_parent_id_idx" ON "_transactional_emails_v_version_recipients_cc" USING btree ("_parent_id");
  CREATE INDEX "_transactional_emails_v_version_recipients_bcc_order_idx" ON "_transactional_emails_v_version_recipients_bcc" USING btree ("_order");
  CREATE INDEX "_transactional_emails_v_version_recipients_bcc_parent_id_idx" ON "_transactional_emails_v_version_recipients_bcc" USING btree ("_parent_id");
  CREATE INDEX "_transactional_emails_v_parent_idx" ON "_transactional_emails_v" USING btree ("parent_id");
  CREATE INDEX "_transactional_emails_v_version_version_key_idx" ON "_transactional_emails_v" USING btree ("version_key");
  CREATE INDEX "_transactional_emails_v_version_version_group_idx" ON "_transactional_emails_v" USING btree ("version_group");
  CREATE INDEX "_transactional_emails_v_version_version_in_use_idx" ON "_transactional_emails_v" USING btree ("version_in_use");
  CREATE INDEX "_transactional_emails_v_version_version_updated_at_idx" ON "_transactional_emails_v" USING btree ("version_updated_at");
  CREATE INDEX "_transactional_emails_v_version_version_created_at_idx" ON "_transactional_emails_v" USING btree ("version_created_at");
  CREATE INDEX "_transactional_emails_v_version_version__status_idx" ON "_transactional_emails_v" USING btree ("version__status");
  CREATE INDEX "_transactional_emails_v_created_at_idx" ON "_transactional_emails_v" USING btree ("created_at");
  CREATE INDEX "_transactional_emails_v_updated_at_idx" ON "_transactional_emails_v" USING btree ("updated_at");
  CREATE INDEX "_transactional_emails_v_latest_idx" ON "_transactional_emails_v" USING btree ("latest");
  CREATE INDEX "email_log_key_idx" ON "email_log" USING btree ("key");
  CREATE INDEX "email_log_status_idx" ON "email_log" USING btree ("status");
  CREATE INDEX "email_log_sent_at_idx" ON "email_log" USING btree ("sent_at");
  CREATE INDEX "email_log_updated_at_idx" ON "email_log" USING btree ("updated_at");
  CREATE INDEX "email_log_created_at_idx" ON "email_log" USING btree ("created_at");
  CREATE INDEX "scheduled_actions_hook_idx" ON "scheduled_actions" USING btree ("hook");
  CREATE INDEX "scheduled_actions_status_idx" ON "scheduled_actions" USING btree ("status");
  CREATE INDEX "scheduled_actions_repeat_idx" ON "scheduled_actions" USING btree ("repeat");
  CREATE INDEX "scheduled_actions_schedule_at_idx" ON "scheduled_actions" USING btree ("schedule_at");
  CREATE INDEX "scheduled_actions_group_idx" ON "scheduled_actions" USING btree ("group");
  CREATE INDEX "scheduled_actions_args_hash_idx" ON "scheduled_actions" USING btree ("args_hash");
  CREATE UNIQUE INDEX "scheduled_actions_unique_key_idx" ON "scheduled_actions" USING btree ("unique_key");
  CREATE INDEX "scheduled_actions_series_key_idx" ON "scheduled_actions" USING btree ("series_key");
  CREATE INDEX "scheduled_actions_last_attempt_at_idx" ON "scheduled_actions" USING btree ("last_attempt_at");
  CREATE INDEX "scheduled_actions_completed_at_idx" ON "scheduled_actions" USING btree ("completed_at");
  CREATE INDEX "scheduled_actions_claimed_until_idx" ON "scheduled_actions" USING btree ("claimed_until");
  CREATE INDEX "scheduled_actions_updated_at_idx" ON "scheduled_actions" USING btree ("updated_at");
  CREATE INDEX "scheduled_actions_created_at_idx" ON "scheduled_actions" USING btree ("created_at");
  CREATE INDEX "status_scheduleAt_idx" ON "scheduled_actions" USING btree ("status","schedule_at");
  CREATE INDEX "hook_argsHash_status_idx" ON "scheduled_actions" USING btree ("hook","args_hash","status");
  CREATE INDEX "group_status_idx" ON "scheduled_actions" USING btree ("group","status");
  CREATE INDEX "status_claimedUntil_idx" ON "scheduled_actions" USING btree ("status","claimed_until");
  CREATE INDEX "scheduled_action_logs_action_idx" ON "scheduled_action_logs" USING btree ("action_id");
  CREATE INDEX "scheduled_action_logs_updated_at_idx" ON "scheduled_action_logs" USING btree ("updated_at");
  CREATE INDEX "scheduled_action_logs_created_at_idx" ON "scheduled_action_logs" USING btree ("created_at");
  CREATE INDEX "email_settings_admin_recipients_order_idx" ON "email_settings_admin_recipients" USING btree ("_order");
  CREATE INDEX "email_settings_admin_recipients_parent_id_idx" ON "email_settings_admin_recipients" USING btree ("_parent_id");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_sessions_fk" FOREIGN KEY ("sessions_id") REFERENCES "public"."sessions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_accounts_fk" FOREIGN KEY ("accounts_id") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_verifications_fk" FOREIGN KEY ("verifications_id") REFERENCES "public"."verifications"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_api_keys_fk" FOREIGN KEY ("api_keys_id") REFERENCES "public"."api_keys"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_two_factors_fk" FOREIGN KEY ("two_factors_id") REFERENCES "public"."two_factors"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_passkeys_fk" FOREIGN KEY ("passkeys_id") REFERENCES "public"."passkeys"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_organizations_fk" FOREIGN KEY ("organizations_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_members_fk" FOREIGN KEY ("members_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_invitations_fk" FOREIGN KEY ("invitations_id") REFERENCES "public"."invitations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_subscriptions_fk" FOREIGN KEY ("subscriptions_id") REFERENCES "public"."subscriptions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_admin_invitations_fk" FOREIGN KEY ("admin_invitations_id") REFERENCES "public"."admin_invitations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_transactional_emails_fk" FOREIGN KEY ("transactional_emails_id") REFERENCES "public"."transactional_emails"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_email_log_fk" FOREIGN KEY ("email_log_id") REFERENCES "public"."email_log"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_sessions_id_idx" ON "payload_locked_documents_rels" USING btree ("sessions_id");
  CREATE INDEX "payload_locked_documents_rels_accounts_id_idx" ON "payload_locked_documents_rels" USING btree ("accounts_id");
  CREATE INDEX "payload_locked_documents_rels_verifications_id_idx" ON "payload_locked_documents_rels" USING btree ("verifications_id");
  CREATE INDEX "payload_locked_documents_rels_api_keys_id_idx" ON "payload_locked_documents_rels" USING btree ("api_keys_id");
  CREATE INDEX "payload_locked_documents_rels_two_factors_id_idx" ON "payload_locked_documents_rels" USING btree ("two_factors_id");
  CREATE INDEX "payload_locked_documents_rels_passkeys_id_idx" ON "payload_locked_documents_rels" USING btree ("passkeys_id");
  CREATE INDEX "payload_locked_documents_rels_organizations_id_idx" ON "payload_locked_documents_rels" USING btree ("organizations_id");
  CREATE INDEX "payload_locked_documents_rels_members_id_idx" ON "payload_locked_documents_rels" USING btree ("members_id");
  CREATE INDEX "payload_locked_documents_rels_invitations_id_idx" ON "payload_locked_documents_rels" USING btree ("invitations_id");
  CREATE INDEX "payload_locked_documents_rels_subscriptions_id_idx" ON "payload_locked_documents_rels" USING btree ("subscriptions_id");
  CREATE INDEX "payload_locked_documents_rels_admin_invitations_id_idx" ON "payload_locked_documents_rels" USING btree ("admin_invitations_id");
  CREATE INDEX "payload_locked_documents_rels_transactional_emails_id_idx" ON "payload_locked_documents_rels" USING btree ("transactional_emails_id");
  CREATE INDEX "payload_locked_documents_rels_email_log_id_idx" ON "payload_locked_documents_rels" USING btree ("email_log_id");
  UPDATE "users" SET "email_verified" = true;
  INSERT INTO "users_role" ("order", "parent_id", "value")
    SELECT 1, "id", 'admin'::"enum_users_role" FROM "users";
  INSERT INTO "accounts" ("issuer", "account_id", "provider_id", "user_id", "password", "created_at", "updated_at")
    SELECT 'local:credential', "id"::varchar, 'credential', "id", 'payload:' || "salt" || ':' || "hash", now(), now()
    FROM "users" WHERE "salt" IS NOT NULL AND "hash" IS NOT NULL;

  ALTER TABLE "users" DROP COLUMN "reset_password_token";
  ALTER TABLE "users" DROP COLUMN "reset_password_expiration";
  ALTER TABLE "users" DROP COLUMN "salt";
  ALTER TABLE "users" DROP COLUMN "hash";
  ALTER TABLE "users" DROP COLUMN "reset_password_requested_at";
  ALTER TABLE "users" DROP COLUMN "login_attempts";
  ALTER TABLE "users" DROP COLUMN "lock_until";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "users_sessions" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"created_at" timestamp(3) with time zone,
  	"expires_at" timestamp(3) with time zone NOT NULL
  );
  
  ALTER TABLE "users_role" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "users_tenants" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sessions" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "accounts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "verifications" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "api_keys" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "two_factors" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "passkeys" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "organizations" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "members" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "invitations" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "subscriptions" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "admin_invitations" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "transactional_emails_recipients_to" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "transactional_emails_recipients_cc" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "transactional_emails_recipients_bcc" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "transactional_emails" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_transactional_emails_v_version_recipients_to" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_transactional_emails_v_version_recipients_cc" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_transactional_emails_v_version_recipients_bcc" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_transactional_emails_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "email_log" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "scheduled_actions" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "scheduled_action_logs" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "email_settings_admin_recipients" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "email_settings" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "scheduler_status" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload_jobs_stats" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "users_role" CASCADE;
  DROP TABLE "users_tenants" CASCADE;
  DROP TABLE "sessions" CASCADE;
  DROP TABLE "accounts" CASCADE;
  DROP TABLE "verifications" CASCADE;
  DROP TABLE "api_keys" CASCADE;
  DROP TABLE "two_factors" CASCADE;
  DROP TABLE "passkeys" CASCADE;
  DROP TABLE "organizations" CASCADE;
  DROP TABLE "members" CASCADE;
  DROP TABLE "invitations" CASCADE;
  DROP TABLE "subscriptions" CASCADE;
  DROP TABLE "admin_invitations" CASCADE;
  DROP TABLE "transactional_emails_recipients_to" CASCADE;
  DROP TABLE "transactional_emails_recipients_cc" CASCADE;
  DROP TABLE "transactional_emails_recipients_bcc" CASCADE;
  DROP TABLE "transactional_emails" CASCADE;
  DROP TABLE "_transactional_emails_v_version_recipients_to" CASCADE;
  DROP TABLE "_transactional_emails_v_version_recipients_cc" CASCADE;
  DROP TABLE "_transactional_emails_v_version_recipients_bcc" CASCADE;
  DROP TABLE "_transactional_emails_v" CASCADE;
  DROP TABLE "email_log" CASCADE;
  DROP TABLE "scheduled_actions" CASCADE;
  DROP TABLE "scheduled_action_logs" CASCADE;
  DROP TABLE "email_settings_admin_recipients" CASCADE;
  DROP TABLE "email_settings" CASCADE;
  DROP TABLE "scheduler_status" CASCADE;
  DROP TABLE "payload_jobs_stats" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_sessions_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_accounts_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_verifications_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_api_keys_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_two_factors_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_passkeys_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_organizations_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_members_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_invitations_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_subscriptions_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_admin_invitations_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_transactional_emails_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_email_log_fk";
  
  ALTER TABLE "payload_jobs_log" ALTER COLUMN "task_slug" SET DATA TYPE text;
  DROP TYPE "public"."enum_payload_jobs_log_task_slug";
  CREATE TYPE "public"."enum_payload_jobs_log_task_slug" AS ENUM('inline', 'consentPurgeRecords');
  ALTER TABLE "payload_jobs_log" ALTER COLUMN "task_slug" SET DATA TYPE "public"."enum_payload_jobs_log_task_slug" USING "task_slug"::"public"."enum_payload_jobs_log_task_slug";
  ALTER TABLE "payload_jobs" ALTER COLUMN "task_slug" SET DATA TYPE text;
  DROP TYPE "public"."enum_payload_jobs_task_slug";
  CREATE TYPE "public"."enum_payload_jobs_task_slug" AS ENUM('inline', 'consentPurgeRecords');
  ALTER TABLE "payload_jobs" ALTER COLUMN "task_slug" SET DATA TYPE "public"."enum_payload_jobs_task_slug" USING "task_slug"::"public"."enum_payload_jobs_task_slug";
  DROP INDEX "payload_locked_documents_rels_sessions_id_idx";
  DROP INDEX "payload_locked_documents_rels_accounts_id_idx";
  DROP INDEX "payload_locked_documents_rels_verifications_id_idx";
  DROP INDEX "payload_locked_documents_rels_api_keys_id_idx";
  DROP INDEX "payload_locked_documents_rels_two_factors_id_idx";
  DROP INDEX "payload_locked_documents_rels_passkeys_id_idx";
  DROP INDEX "payload_locked_documents_rels_organizations_id_idx";
  DROP INDEX "payload_locked_documents_rels_members_id_idx";
  DROP INDEX "payload_locked_documents_rels_invitations_id_idx";
  DROP INDEX "payload_locked_documents_rels_subscriptions_id_idx";
  DROP INDEX "payload_locked_documents_rels_admin_invitations_id_idx";
  DROP INDEX "payload_locked_documents_rels_transactional_emails_id_idx";
  DROP INDEX "payload_locked_documents_rels_email_log_id_idx";
  ALTER TABLE "users" ALTER COLUMN "name" DROP NOT NULL;
  ALTER TABLE "consent_settings" ALTER COLUMN "recording_mode" SET DEFAULT 'anonymous';
  ALTER TABLE "users" ADD COLUMN "reset_password_token" varchar;
  ALTER TABLE "users" ADD COLUMN "reset_password_expiration" timestamp(3) with time zone;
  ALTER TABLE "users" ADD COLUMN "salt" varchar;
  ALTER TABLE "users" ADD COLUMN "hash" varchar;
  ALTER TABLE "users" ADD COLUMN "reset_password_requested_at" timestamp(3) with time zone;
  ALTER TABLE "users" ADD COLUMN "login_attempts" numeric DEFAULT 0;
  ALTER TABLE "users" ADD COLUMN "lock_until" timestamp(3) with time zone;
  ALTER TABLE "users_sessions" ADD CONSTRAINT "users_sessions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "users_sessions_order_idx" ON "users_sessions" USING btree ("_order");
  CREATE INDEX "users_sessions_parent_id_idx" ON "users_sessions" USING btree ("_parent_id");
  ALTER TABLE "users" DROP COLUMN "onboarded_at";
  ALTER TABLE "users" DROP COLUMN "email_verified";
  ALTER TABLE "users" DROP COLUMN "image";
  ALTER TABLE "users" DROP COLUMN "banned";
  ALTER TABLE "users" DROP COLUMN "ban_reason";
  ALTER TABLE "users" DROP COLUMN "ban_expires";
  ALTER TABLE "users" DROP COLUMN "two_factor_enabled";
  ALTER TABLE "users" DROP COLUMN "stripe_customer_id";
  ALTER TABLE "payload_jobs" DROP COLUMN "meta";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "sessions_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "accounts_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "verifications_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "api_keys_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "two_factors_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "passkeys_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "organizations_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "members_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "invitations_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "subscriptions_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "admin_invitations_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "transactional_emails_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "email_log_id";
  DROP TYPE "public"."enum_users_role";
  DROP TYPE "public"."enum_admin_invitations_role";
  DROP TYPE "public"."enum_transactional_emails_audience";
  DROP TYPE "public"."enum_transactional_emails_status";
  DROP TYPE "public"."enum__transactional_emails_v_version_audience";
  DROP TYPE "public"."enum__transactional_emails_v_version_status";
  DROP TYPE "public"."enum_email_log_status";
  DROP TYPE "public"."enum_scheduled_actions_status";
  DROP TYPE "public"."enum_scheduled_actions_repeat";
  DROP TYPE "public"."enum_scheduled_actions_last_outcome";
  DROP TYPE "public"."enum_scheduled_actions_failure_reason";
  DROP TYPE "public"."enum_scheduled_actions_source";
  DROP TYPE "public"."enum_scheduled_action_logs_event";
  DROP TYPE "public"."enum_scheduled_action_logs_level";`)
}
