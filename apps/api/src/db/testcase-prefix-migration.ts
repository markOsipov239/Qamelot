export const testcasePrefixMigration = {
  id: "027_testcase_key_prefixes",
  statements: [
    `ALTER TABLE testcase_sections ADD COLUMN case_key_prefix text`,
    `CREATE TABLE testcase_key_counters (
       project_id integer NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
       prefix text NOT NULL,
       last_issued integer NOT NULL DEFAULT 0,
       PRIMARY KEY (project_id, prefix)
     )`,
  ],
};
