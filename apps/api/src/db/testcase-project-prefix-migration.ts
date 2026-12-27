export const testcaseProjectPrefixMigration = {
  id: "028_testcase_project_prefix",
  statements: [
    `ALTER TABLE projects ADD COLUMN testcase_key_prefix text`,
  ],
};
