export const testcaseFieldConfigMigration = {
  id: "032_testcase_field_display_config",
  statements: [
    `ALTER TABLE projects ADD COLUMN IF NOT EXISTS testcase_team_options jsonb NOT NULL DEFAULT '[]'::jsonb`,
    `ALTER TABLE projects ADD COLUMN IF NOT EXISTS testcase_tag_options jsonb NOT NULL DEFAULT '[]'::jsonb`,
    `UPDATE projects AS project
       SET testcase_field_sections = COALESCE((
         SELECT jsonb_agg(
           CASE WHEN item.section ? 'visible' THEN item.section
             ELSE jsonb_set(item.section, '{visible}', 'true'::jsonb, true)
           END
           ORDER BY CASE item.section->>'id'
             WHEN 'general' THEN 0
             WHEN 'automation' THEN 1
             WHEN 'source' THEN 2
             WHEN 'other' THEN 3
             ELSE 4
           END, item.position
         )
         FROM jsonb_array_elements(project.testcase_field_sections) WITH ORDINALITY AS item(section, position)
       ), '[]'::jsonb)
       WHERE jsonb_typeof(project.testcase_field_sections) = 'array'`,
    `ALTER TABLE projects ALTER COLUMN testcase_field_sections SET DEFAULT '[
       {"id":"general","name":"General","visible":true},
       {"id":"automation","name":"Automation","visible":true},
       {"id":"source","name":"Source","visible":true},
       {"id":"other","name":"Other","visible":true}
     ]'::jsonb`,
  ],
};
