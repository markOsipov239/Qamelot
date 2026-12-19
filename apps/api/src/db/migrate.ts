import type { Pool } from "pg";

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
