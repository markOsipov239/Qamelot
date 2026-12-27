export const testcaseFieldsMigration = {
  id: "031_testcase_custom_fields",
  statements: [
    `ALTER TABLE projects ADD COLUMN testcase_field_sections jsonb NOT NULL DEFAULT '[
       {"id":"automation","name":"Automation"},
       {"id":"source","name":"Source"},
       {"id":"general","name":"General"},
       {"id":"other","name":"Other"}
     ]'::jsonb`,
    `ALTER TABLE projects ADD COLUMN testcase_custom_fields jsonb NOT NULL DEFAULT '[]'::jsonb`,
    `ALTER TABLE testcases ADD COLUMN custom_fields jsonb NOT NULL DEFAULT '{}'::jsonb`,
  ],
};
