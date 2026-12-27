export const testcaseAutomationMigration = {
  id: "024-testcase-automation-export",
  statements: [
    `ALTER TABLE projects
       ADD COLUMN IF NOT EXISTS auto_test_export_enabled boolean NOT NULL DEFAULT false,
       ADD COLUMN IF NOT EXISTS auto_test_export_fields jsonb NOT NULL DEFAULT '["title","steps","automationStatus","automatedTestName"]'::jsonb`,
    `ALTER TABLE testcases
       ADD COLUMN IF NOT EXISTS automation_status text NOT NULL DEFAULT 'manual',
       ADD COLUMN IF NOT EXISTS automated_test_name text NOT NULL DEFAULT ''`,
    `ALTER TABLE test_results
       ADD COLUMN IF NOT EXISTS testcase_exported_at timestamptz`,
  ],
};
