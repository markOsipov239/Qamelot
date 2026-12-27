export const testcaseStatusMigration = {
  id: "026_testcase_status",
  statements: [
    `ALTER TABLE testcases ADD COLUMN status text NOT NULL DEFAULT 'actual'`,
    `ALTER TABLE testcases ALTER COLUMN status SET DEFAULT 'draft'`,
  ],
};
