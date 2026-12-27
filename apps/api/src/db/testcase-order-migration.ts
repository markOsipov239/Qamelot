export const testcaseOrderMigration = {
  id: "023_testcase_order",
  statements: [
    `ALTER TABLE testcases ADD COLUMN sort_order integer NOT NULL DEFAULT 0`,
    `WITH ordered AS (
       SELECT id, row_number() OVER (
         PARTITION BY project_id, section_id ORDER BY case_key, id
       ) - 1 AS position
       FROM testcases
     )
     UPDATE testcases AS testcase
     SET sort_order = ordered.position
     FROM ordered
     WHERE ordered.id = testcase.id`,
    `CREATE INDEX testcases_order_idx ON testcases (project_id, section_id, sort_order, case_key)`,
  ],
};
