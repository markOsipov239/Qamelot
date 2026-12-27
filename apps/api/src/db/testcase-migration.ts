export const testcaseMigration = {
  id: "021_testcase_sections",
  statements: [
    `CREATE TABLE testcase_sections (
       id uuid PRIMARY KEY,
       project_id integer NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
       parent_id uuid,
       name text NOT NULL,
       UNIQUE (project_id, id),
       CHECK (parent_id <> id),
       FOREIGN KEY (project_id, parent_id) REFERENCES testcase_sections(project_id, id)
     )`,
    `CREATE UNIQUE INDEX testcase_section_siblings
       ON testcase_sections(project_id, parent_id, lower(name)) NULLS NOT DISTINCT`,
    `ALTER TABLE testcases
       ADD COLUMN section_id uuid,
       ADD COLUMN preconditions text NOT NULL DEFAULT '',
       ADD COLUMN steps jsonb NOT NULL DEFAULT '[]'::jsonb,
       ADD COLUMN tags jsonb NOT NULL DEFAULT '[]'::jsonb,
       ADD FOREIGN KEY (project_id, section_id) REFERENCES testcase_sections(project_id, id)`,
    `CREATE INDEX testcase_section_cases ON testcases (project_id, section_id)`,
  ],
};
