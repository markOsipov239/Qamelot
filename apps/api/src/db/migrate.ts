import type { Pool } from "pg";
import { testcaseMigration } from "./testcase-migration.js";
import { testcaseOrderMigration } from "./testcase-order-migration.js";
import { testcaseAutomationMigration } from "./testcase-automation-migration.js";
import { testcaseSectionOrderMigration } from "./testcase-section-order-migration.js";
import { testcaseStatusMigration } from "./testcase-status-migration.js";
import { testcasePrefixMigration } from "./testcase-prefix-migration.js";
import { testcaseProjectPrefixMigration } from "./testcase-project-prefix-migration.js";
import { testcaseRootSectionNameMigration } from "./testcase-root-section-name-migration.js";
import { testcaseRunnerIdMigration } from "./testcase-runner-id-migration.js";
import { testcaseFieldsMigration } from "./testcase-fields-migration.js";
import { testcaseFieldConfigMigration } from "./testcase-field-config-migration.js";
import { projectBaseOptionMigration } from "./project-base-option-migration.js";
import { testRunMigration } from "./test-run-migration.js";
import { testcaseStepTemplateMigration } from "./testcase-step-template-migration.js";
import { testcaseAuthorsMigration } from "./testcase-authors-migration.js";

const migrations = [
  {
    id: "001_auth",
    statements: [
      `CREATE TABLE IF NOT EXISTS users (
        id uuid PRIMARY KEY,
        username text NOT NULL UNIQUE,
        created_at timestamptz NOT NULL DEFAULT now()
      )`,
      `CREATE TABLE IF NOT EXISTS identities (
        id uuid PRIMARY KEY,
        user_id uuid NOT NULL REFERENCES users (id),
        provider text NOT NULL CHECK (provider IN ('local', 'google', 'azure', 'ad')),
        subject text NOT NULL,
        password_hash text,
        CHECK ((provider = 'local') = (password_hash IS NOT NULL)),
        UNIQUE (provider, subject)
      )`,
      `CREATE TABLE IF NOT EXISTS role_assignments (
        id uuid PRIMARY KEY,
        user_id uuid NOT NULL REFERENCES users (id),
        scope text NOT NULL CHECK (scope IN ('global', 'group', 'project')),
        role_key text NOT NULL,
        group_id uuid,
        project_id uuid,
        CHECK (
          (scope = 'global' AND group_id IS NULL AND project_id IS NULL)
          OR (scope = 'group' AND group_id IS NOT NULL AND project_id IS NULL)
          OR (scope = 'project' AND project_id IS NOT NULL AND group_id IS NULL)
        )
      )`,
      `CREATE UNIQUE INDEX IF NOT EXISTS role_assignments_global_role
        ON role_assignments (user_id, role_key)
        WHERE scope = 'global'`,
      `CREATE TABLE IF NOT EXISTS sessions (
        id uuid PRIMARY KEY,
        user_id uuid NOT NULL REFERENCES users (id),
        token_hash text NOT NULL UNIQUE,
        expires_at timestamptz NOT NULL
      )`,
    ],
  },
  {
    id: "002_agent",
    statements: [
      `CREATE TABLE IF NOT EXISTS agent_settings (
        id text PRIMARY KEY,
        chat_model text NOT NULL,
        embedding_model text NOT NULL
      )`,
    ],
  },
  {
    id: "003_rules",
    statements: [
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS agent_rules text NOT NULL DEFAULT ''`,
      `ALTER TABLE agent_settings ADD COLUMN IF NOT EXISTS rules text NOT NULL DEFAULT ''`,
    ],
  },
  {
    id: "004_access",
    statements: [
      `CREATE TABLE IF NOT EXISTS projects (
        id uuid PRIMARY KEY,
        name text NOT NULL,
        description text NOT NULL DEFAULT '',
        avatar text NOT NULL DEFAULT '',
        rules text NOT NULL DEFAULT ''
      )`,
      `CREATE TABLE IF NOT EXISTS project_members (
        project_id uuid NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
        user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
        PRIMARY KEY (project_id, user_id)
      )`,
      `CREATE TABLE IF NOT EXISTS groups (
        id uuid PRIMARY KEY,
        name text NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS group_members (
        group_id uuid NOT NULL REFERENCES groups (id) ON DELETE CASCADE,
        user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
        PRIMARY KEY (group_id, user_id)
      )`,
      `CREATE TABLE IF NOT EXISTS group_grants (
        id uuid PRIMARY KEY,
        group_id uuid NOT NULL REFERENCES groups (id) ON DELETE CASCADE,
        global_admin boolean NOT NULL DEFAULT false,
        project_id uuid REFERENCES projects (id) ON DELETE CASCADE
      )`,
    ],
  },
  {
    id: "005_project_ids",
    statements: [
      `CREATE TABLE IF NOT EXISTS project_id_counter (
        last_issued integer NOT NULL
      )`,
      `INSERT INTO project_id_counter (last_issued)
       SELECT 0
       WHERE NOT EXISTS (SELECT 1 FROM project_id_counter)`,
      `DO $migrate$
       BEGIN
         IF EXISTS (
           SELECT 1
           FROM information_schema.columns
           WHERE table_schema = 'public'
             AND table_name = 'projects'
             AND column_name = 'id'
             AND data_type = 'uuid'
         ) THEN
           ALTER TABLE project_members DROP CONSTRAINT IF EXISTS project_members_project_id_fkey;
           ALTER TABLE group_grants DROP CONSTRAINT IF EXISTS group_grants_project_id_fkey;
           ALTER TABLE project_members DROP CONSTRAINT IF EXISTS project_members_pkey;

           CREATE TEMP TABLE project_id_map (
             old_id uuid PRIMARY KEY,
             new_id integer NOT NULL
           );
           INSERT INTO project_id_map (old_id, new_id)
           SELECT id, row_number() OVER (ORDER BY name, id::text)
           FROM projects;

           ALTER TABLE projects ADD COLUMN id_num integer;
           UPDATE projects AS project
           SET id_num = mapped.new_id
           FROM project_id_map AS mapped
           WHERE project.id = mapped.old_id;

           ALTER TABLE project_members ADD COLUMN project_id_num integer;
           UPDATE project_members AS member
           SET project_id_num = mapped.new_id
           FROM project_id_map AS mapped
           WHERE member.project_id = mapped.old_id;

           ALTER TABLE group_grants ADD COLUMN project_id_num integer;
           UPDATE group_grants AS grant_row
           SET project_id_num = mapped.new_id
           FROM project_id_map AS mapped
           WHERE grant_row.project_id = mapped.old_id;

           ALTER TABLE role_assignments ADD COLUMN project_id_num integer;
           UPDATE role_assignments AS assignment
           SET project_id_num = mapped.new_id
           FROM project_id_map AS mapped
           WHERE assignment.project_id = mapped.old_id;

           ALTER TABLE project_members DROP COLUMN project_id;
           ALTER TABLE project_members RENAME COLUMN project_id_num TO project_id;
           ALTER TABLE project_members ALTER COLUMN project_id SET NOT NULL;
           ALTER TABLE project_members ADD PRIMARY KEY (project_id, user_id);

           ALTER TABLE group_grants DROP COLUMN project_id;
           ALTER TABLE group_grants RENAME COLUMN project_id_num TO project_id;

           ALTER TABLE role_assignments DROP COLUMN project_id;
           ALTER TABLE role_assignments RENAME COLUMN project_id_num TO project_id;

           ALTER TABLE projects DROP CONSTRAINT projects_pkey;
           ALTER TABLE projects DROP COLUMN id;
           ALTER TABLE projects RENAME COLUMN id_num TO id;
           ALTER TABLE projects ALTER COLUMN id SET NOT NULL;
           ALTER TABLE projects ADD PRIMARY KEY (id);

           ALTER TABLE project_members
             ADD CONSTRAINT project_members_project_id_fkey
             FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE;
           ALTER TABLE group_grants
             ADD CONSTRAINT group_grants_project_id_fkey
             FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE;
         END IF;
       END
       $migrate$`,
      `UPDATE project_id_counter
       SET last_issued = GREATEST(
         last_issued,
         COALESCE((SELECT MAX(id) FROM projects), 0)
       )`,
    ],
  },
  {
    id: "006_search_filters",
    statements: [
      `CREATE TABLE IF NOT EXISTS search_filters (
        id uuid PRIMARY KEY,
        scope text NOT NULL,
        payload jsonb NOT NULL,
        created_by uuid NOT NULL REFERENCES users (id),
        expires_at timestamptz NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS search_filters_expires_at ON search_filters (expires_at)`,
    ],
  },
  {
    id: "007_profiles",
    statements: [
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS display_name text NOT NULL DEFAULT ''`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar text NOT NULL DEFAULT ''`,
      `UPDATE users SET display_name = username WHERE display_name = ''`,
      `UPDATE users SET display_name = 'Admin'
       WHERE id IN (SELECT user_id FROM role_assignments WHERE scope = 'global' AND role_key = 'superadmin')`,
      `ALTER TABLE group_grants ADD COLUMN IF NOT EXISTS role_key text`,
      `UPDATE group_grants SET role_key = 'admin' WHERE project_id IS NOT NULL AND (role_key IS NULL OR role_key = '')`,
      `UPDATE role_assignments SET role_key = 'admin' WHERE scope = 'project' AND role_key = 'project-admin'`,
    ],
  },
  {
    id: "008_integrations",
    statements: [
      `CREATE TABLE IF NOT EXISTS integrations (
        id uuid PRIMARY KEY,
        name text NOT NULL UNIQUE,
        system text NOT NULL,
        category text NOT NULL,
        config jsonb NOT NULL,
        secrets jsonb NOT NULL,
        templates jsonb NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS project_integrations (
        project_id integer NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
        integration_id uuid NOT NULL REFERENCES integrations (id) ON DELETE CASCADE,
        config jsonb NOT NULL,
        PRIMARY KEY (project_id, integration_id)
      )`,
    ],
  },
  {
    id: "009_blocked_tests",
    statements: [
      `CREATE TABLE IF NOT EXISTS blocked_tests (
        id uuid PRIMARY KEY,
        project_id integer NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
        full_name text NOT NULL,
        short_name text NOT NULL,
        testcase_id text NOT NULL DEFAULT '',
        tms_task text NOT NULL DEFAULT '',
        comment text NOT NULL DEFAULT '',
        branch_filter text NOT NULL DEFAULT '',
        team text NOT NULL DEFAULT '',
        allow_trial_runs boolean NOT NULL DEFAULT false,
        block_date timestamptz NOT NULL DEFAULT now()
      )`,
      `CREATE UNIQUE INDEX IF NOT EXISTS blocked_tests_project_full_name
        ON blocked_tests (project_id, full_name)`,
      `CREATE TABLE IF NOT EXISTS blocked_test_events (
        id uuid PRIMARY KEY,
        project_id integer NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
        event text NOT NULL CHECK (event IN ('block', 'edit', 'unblock')),
        occurred_at timestamptz NOT NULL DEFAULT now(),
        blocked_test jsonb NOT NULL
      )`,
    ],
  },
  {
    id: "010_blocked_test_authors",
    statements: [
      `ALTER TABLE blocked_tests ADD COLUMN IF NOT EXISTS comment_author_id text NOT NULL DEFAULT ''`,
      `ALTER TABLE blocked_tests ADD COLUMN IF NOT EXISTS comment_author_name text NOT NULL DEFAULT ''`,
      `ALTER TABLE blocked_test_events ADD COLUMN IF NOT EXISTS author_id text NOT NULL DEFAULT ''`,
      `ALTER TABLE blocked_test_events ADD COLUMN IF NOT EXISTS author_name text NOT NULL DEFAULT ''`,
    ],
  },
  {
    id: "011_search_filter_names",
    statements: [
      `DELETE FROM search_filters`,
      `ALTER TABLE search_filters ADD COLUMN IF NOT EXISTS name text NOT NULL DEFAULT ''`,
      `ALTER TABLE search_filters ADD COLUMN IF NOT EXISTS author_name text NOT NULL DEFAULT ''`,
    ],
  },
  {
    id: "012_testrun_forms",
    statements: [
      `CREATE TABLE IF NOT EXISTS testrun_forms (
        project_id integer PRIMARY KEY REFERENCES projects (id) ON DELETE CASCADE,
        default_branch text NOT NULL DEFAULT 'dev',
        params jsonb NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS testrun_form_presets (
        id uuid PRIMARY KEY,
        project_id integer NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
        name text NOT NULL,
        visibility text NOT NULL CHECK (visibility IN ('public', 'personal')),
        owner_id uuid NOT NULL REFERENCES users (id),
        default_branch text NOT NULL DEFAULT 'dev',
        params jsonb NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      )`,
      `CREATE UNIQUE INDEX IF NOT EXISTS testrun_form_presets_public_name
        ON testrun_form_presets (project_id, name)
        WHERE visibility = 'public'`,
      `CREATE UNIQUE INDEX IF NOT EXISTS testrun_form_presets_personal_name
        ON testrun_form_presets (project_id, owner_id, name)
        WHERE visibility = 'personal'`,
      `CREATE TABLE IF NOT EXISTS testrun_form_preset_favorites (
        user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
        preset_id uuid NOT NULL REFERENCES testrun_form_presets (id) ON DELETE CASCADE,
        PRIMARY KEY (user_id, preset_id)
      )`,
    ],
  },
  {
    id: "013_testruns",
    statements: [
      `CREATE TABLE IF NOT EXISTS testruns (
        id text PRIMARY KEY,
        project_id integer NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
        status text NOT NULL CHECK (status IN ('CREATED', 'PROCESSING', 'FINISHED', 'CANCELED', 'ERROR')),
        branch text NOT NULL DEFAULT '',
        commit text NOT NULL DEFAULT '',
        environment text NOT NULL DEFAULT '',
        retries integer NOT NULL DEFAULT 1,
        parallel_threads integer NOT NULL DEFAULT 1,
        params jsonb NOT NULL,
        tags jsonb NOT NULL,
        runners jsonb NOT NULL,
        tests_count integer NOT NULL DEFAULT 0,
        success_count integer NOT NULL DEFAULT 0,
        fails_count integer NOT NULL DEFAULT 0,
        created_at timestamptz NOT NULL DEFAULT now(),
        started_at timestamptz,
        ended_at timestamptz,
        duration_ms integer,
        cicd_job_id text
      )`,
      `CREATE INDEX IF NOT EXISTS testruns_project_id_id
        ON testruns (project_id, id DESC)`,
    ],
  },
  {
    id: "014_runner_results",
    statements: [
      `CREATE TABLE IF NOT EXISTS runner_tokens (
        project_id integer PRIMARY KEY REFERENCES projects (id) ON DELETE CASCADE,
        token_hash text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      )`,
      `CREATE TABLE IF NOT EXISTS testcases (
        id uuid PRIMARY KEY,
        project_id integer NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
        case_key text NOT NULL,
        title text NOT NULL,
        description text NOT NULL DEFAULT '',
        team text NOT NULL DEFAULT '',
        source text NOT NULL DEFAULT 'qamelot',
        external_url text NOT NULL DEFAULT '',
        external_id text NOT NULL DEFAULT '',
        legacy_id text NOT NULL DEFAULT '',
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE (project_id, case_key)
      )`,
      `CREATE TABLE IF NOT EXISTS test_results (
        id uuid PRIMARY KEY,
        project_id integer NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
        test_run_id text NOT NULL REFERENCES testruns (id) ON DELETE CASCADE,
        testcase_id text NOT NULL DEFAULT '',
        case_id uuid REFERENCES testcases (id) ON DELETE SET NULL,
        full_name text NOT NULL,
        short_name text NOT NULL,
        title text NOT NULL DEFAULT '',
        status text NOT NULL CHECK (status IN ('WAITING', 'PROCESSING', 'SUCCESS', 'FAILURE', 'SKIPPED')),
        attempts integer NOT NULL DEFAULT 0,
        duration_ms integer,
        expected_duration_ms integer NOT NULL DEFAULT 30000,
        message text NOT NULL DEFAULT '',
        runner text NOT NULL DEFAULT '',
        thread text NOT NULL DEFAULT '',
        tags jsonb NOT NULL,
        reviewed boolean NOT NULL DEFAULT false,
        resolution text NOT NULL DEFAULT 'Unreviewed',
        lease_until timestamptz,
        started_at timestamptz,
        ended_at timestamptz,
        UNIQUE (test_run_id, full_name)
      )`,
      `CREATE INDEX IF NOT EXISTS test_results_run_status
        ON test_results (test_run_id, status)`,
      `CREATE INDEX IF NOT EXISTS test_results_project_name
        ON test_results (project_id, full_name)`,
      `CREATE TABLE IF NOT EXISTS test_result_retries (
        id uuid PRIMARY KEY,
        result_id uuid NOT NULL REFERENCES test_results (id) ON DELETE CASCADE,
        attempt integer NOT NULL,
        status text NOT NULL,
        duration_ms integer,
        message text NOT NULL DEFAULT '',
        runner text NOT NULL DEFAULT '',
        thread text NOT NULL DEFAULT '',
        history jsonb NOT NULL,
        steps jsonb NOT NULL,
        started_at timestamptz,
        ended_at timestamptz,
        UNIQUE (result_id, attempt)
      )`,
      `CREATE TABLE IF NOT EXISTS test_result_attachments (
        id uuid PRIMARY KEY,
        result_id uuid NOT NULL REFERENCES test_results (id) ON DELETE CASCADE,
        attempt integer NOT NULL,
        kind text NOT NULL CHECK (kind IN ('log', 'text', 'image')),
        file_name text NOT NULL,
        content_type text NOT NULL,
        size integer NOT NULL DEFAULT 0,
        object_key text NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS test_result_comments (
        id uuid PRIMARY KEY,
        result_id uuid NOT NULL REFERENCES test_results (id) ON DELETE CASCADE,
        author_id uuid NOT NULL REFERENCES users (id),
        author_name text NOT NULL,
        body text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      )`,
    ],
  },
  {
    id: "015_resolution_names",
    statements: [
      `UPDATE test_results SET resolution = 'BrokenTest' WHERE resolution = 'NeedRepair'`,
      `UPDATE test_results SET resolution = 'EnvironmentProblem' WHERE resolution = 'TechProblem'`,
    ],
  },
  {
    id: "016_llm_token_usage",
    statements: [
      `CREATE TABLE IF NOT EXISTS llm_token_usage (
        id uuid PRIMARY KEY,
        user_id uuid NOT NULL REFERENCES users(id),
        model text NOT NULL,
        kind text NOT NULL CHECK (kind IN ('chat', 'embedding')),
        input_tokens bigint NOT NULL CHECK (input_tokens >= 0),
        output_tokens bigint NOT NULL CHECK (output_tokens >= 0),
        created_at timestamptz NOT NULL DEFAULT now()
      )`,
      `CREATE INDEX IF NOT EXISTS llm_token_usage_created_at ON llm_token_usage (created_at)`,
    ],
  },
  {
    id: "017_user_email",
    statements: [`ALTER TABLE users ADD COLUMN IF NOT EXISTS email text NOT NULL DEFAULT ''`],
  },
  {
    id: "018_agent_conversations",
    statements: [
      `CREATE TABLE IF NOT EXISTS agent_conversations (
        id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        summary text NOT NULL DEFAULT '', summary_through bigint NOT NULL DEFAULT 0,
        created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
      )`,
      `CREATE TABLE IF NOT EXISTS agent_conversation_messages (
        id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        conversation_id uuid NOT NULL REFERENCES agent_conversations(id) ON DELETE CASCADE,
        role text NOT NULL CHECK (role IN ('user', 'assistant')), content text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      )`,
      `CREATE INDEX IF NOT EXISTS agent_messages_conversation ON agent_conversation_messages(conversation_id, id)`,
      `CREATE TABLE IF NOT EXISTS agent_conversation_requests (
        conversation_id uuid NOT NULL REFERENCES agent_conversations(id) ON DELETE CASCADE,
        request_id uuid NOT NULL, status text NOT NULL CHECK (status IN ('processing', 'done', 'failed')),
        response jsonb, created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (conversation_id, request_id)
      )`,
      `CREATE UNIQUE INDEX IF NOT EXISTS agent_one_active_request ON agent_conversation_requests(conversation_id) WHERE status = 'processing'`,
    ],
  },
  {
    id: "019_agent_limits_and_cost",
    statements: [
      `CREATE TABLE IF NOT EXISTS agent_rate_windows (
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        minute timestamptz NOT NULL, requests integer NOT NULL,
        PRIMARY KEY (user_id, minute)
      )`,
      `ALTER TABLE llm_token_usage ADD COLUMN IF NOT EXISTS provider text NOT NULL DEFAULT 'unknown'`,
      `ALTER TABLE llm_token_usage ADD COLUMN IF NOT EXISTS estimated_cost_usd numeric(20, 8)`,
      `CREATE INDEX IF NOT EXISTS llm_usage_user_time ON llm_token_usage(user_id, created_at)`,
    ],
  },
  {
    id: "020_project_cleanup",
    statements: [
      `DELETE FROM role_assignments a WHERE a.project_id IS NOT NULL
         AND NOT EXISTS (SELECT 1 FROM projects p WHERE p.id = a.project_id)`,
      `ALTER TABLE role_assignments ADD FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE`,
      `ALTER TABLE search_filters ADD COLUMN project_id integer GENERATED ALWAYS AS (
         CASE WHEN scope = 'qarantine' THEN (payload->>'projectId')::integer END
       ) STORED`,
      `DELETE FROM search_filters f WHERE f.project_id IS NOT NULL
         AND NOT EXISTS (SELECT 1 FROM projects p WHERE p.id = f.project_id)`,
      `ALTER TABLE search_filters ADD FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE`,
      `CREATE TABLE attachment_cleanup (
         object_key text PRIMARY KEY,
         available_at timestamptz NOT NULL DEFAULT now(),
         attempts integer NOT NULL DEFAULT 0
       )`,
      `CREATE INDEX attachment_cleanup_ready ON attachment_cleanup (available_at)`,
      `CREATE INDEX test_result_attachments_key ON test_result_attachments (object_key)`,
      `CREATE INDEX test_result_attachments_result ON test_result_attachments (result_id)`,
      `CREATE INDEX test_result_comments_result ON test_result_comments (result_id)`,
      `CREATE INDEX test_results_case ON test_results (case_id)`,
      // Capture the exact keys even when a project or run deletes attachments by cascade.
      `CREATE FUNCTION enqueue_attachment_cleanup() RETURNS trigger LANGUAGE plpgsql AS $$
       BEGIN
         INSERT INTO attachment_cleanup (object_key) VALUES (OLD.object_key)
         ON CONFLICT (object_key) DO NOTHING;
         RETURN OLD;
       END;
       $$`,
      `CREATE TRIGGER enqueue_attachment_cleanup AFTER DELETE ON test_result_attachments
         FOR EACH ROW EXECUTE FUNCTION enqueue_attachment_cleanup()`,
    ],
  },
  testcaseMigration,
  testRunMigration,
  testcaseOrderMigration,
  testcaseAutomationMigration,
  testcaseSectionOrderMigration,
  testcaseStatusMigration,
  testcasePrefixMigration,
  testcaseProjectPrefixMigration,
  testcaseRootSectionNameMigration,
  testcaseRunnerIdMigration,
  testcaseFieldsMigration,
  testcaseFieldConfigMigration,
  projectBaseOptionMigration,
  testcaseStepTemplateMigration,
  testcaseAuthorsMigration,
];

export async function migrate(pool: Pool): Promise<void> {
  await pool.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    id text PRIMARY KEY,
    applied_at timestamptz NOT NULL DEFAULT now()
  )`);

  for (const migration of migrations) {
    const existing = await pool.query("SELECT id FROM schema_migrations WHERE id = $1", [migration.id]);
    if (existing.rowCount) {
      continue;
    }

    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      for (const statement of migration.statements) {
        await client.query(statement);
      }
      await client.query("INSERT INTO schema_migrations (id) VALUES ($1)", [migration.id]);
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }
}
