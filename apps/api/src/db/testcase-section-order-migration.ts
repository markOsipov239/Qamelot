export const testcaseSectionOrderMigration = {
  id: "025_testcase_section_order",
  statements: [
    `ALTER TABLE testcase_sections ADD COLUMN sort_order integer NOT NULL DEFAULT 0`,
    `WITH ordered AS (
       SELECT id, row_number() OVER (
         PARTITION BY project_id, parent_id ORDER BY name, id
       ) - 1 AS position
       FROM testcase_sections
     )
     UPDATE testcase_sections AS section
     SET sort_order = ordered.position
     FROM ordered
     WHERE ordered.id = section.id`,
    `CREATE INDEX testcase_sections_order_idx ON testcase_sections (project_id, parent_id, sort_order, id)`,
  ],
};
