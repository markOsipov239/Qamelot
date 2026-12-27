export const projectBaseOptionMigration = {
  id: "033_project_base_option_badges",
  statements: [
    `UPDATE projects
       SET testcase_team_options = COALESCE((
         SELECT jsonb_agg(
           CASE WHEN jsonb_typeof(item.value) = 'string'
             THEN jsonb_build_object('label', item.value #>> '{}', 'icon', 'Circle', 'color', '#64748b')
             ELSE item.value
           END ORDER BY item.position
         )
         FROM jsonb_array_elements(testcase_team_options) WITH ORDINALITY AS item(value, position)
       ), '[]'::jsonb)
       WHERE jsonb_typeof(testcase_team_options) = 'array'`,
    `UPDATE projects
       SET testcase_tag_options = COALESCE((
         SELECT jsonb_agg(
           CASE WHEN jsonb_typeof(item.value) = 'string'
             THEN jsonb_build_object('label', item.value #>> '{}', 'icon', 'Circle', 'color', '#64748b')
             ELSE item.value
           END ORDER BY item.position
         )
         FROM jsonb_array_elements(testcase_tag_options) WITH ORDINALITY AS item(value, position)
       ), '[]'::jsonb)
       WHERE jsonb_typeof(testcase_tag_options) = 'array'`,
  ],
};
