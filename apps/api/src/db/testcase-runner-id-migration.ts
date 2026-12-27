export const testcaseRunnerIdMigration = {
  id: "030_testcase_runner_id",
  statements: [
    `DO $migrate$
     BEGIN
       IF EXISTS (
         SELECT 1 FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = 'testcases' AND column_name = 'legacy_id'
       ) AND NOT EXISTS (
         SELECT 1 FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = 'testcases' AND column_name = 'runner_test_id'
       ) THEN
         ALTER TABLE testcases RENAME COLUMN legacy_id TO runner_test_id;
       ELSIF NOT EXISTS (
         SELECT 1 FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = 'testcases' AND column_name = 'runner_test_id'
       ) THEN
         ALTER TABLE testcases ADD COLUMN runner_test_id text NOT NULL DEFAULT '';
       END IF;
     END
     $migrate$`,
    `UPDATE projects
     SET auto_test_export_fields = auto_test_export_fields - 'legacyId'
     WHERE auto_test_export_fields ? 'legacyId'`,
  ],
};
