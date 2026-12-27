export const testcaseRootSectionNameMigration = {
  id: "029_testcase_root_section_name",
  statements: [
    `ALTER TABLE projects ADD COLUMN testcase_root_section_name text NOT NULL DEFAULT 'All cases'`,
  ],
};
