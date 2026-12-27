export const testcaseAuthorsMigration = {
  id: "035_testcase_authors",
  statements: [
    `ALTER TABLE testcases
      ADD COLUMN created_by uuid REFERENCES users (id) ON DELETE SET NULL,
      ADD COLUMN updated_by uuid REFERENCES users (id) ON DELETE SET NULL`,
  ],
};
