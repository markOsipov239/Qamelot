export const testcaseStepTemplateMigration = {
  id: "034_testcase_step_templates",
  statements: [
    `CREATE TABLE testcase_step_templates (
      id uuid PRIMARY KEY,
      project_id integer NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
      name text NOT NULL,
      step jsonb NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE (project_id, name)
    )`,
  ],
};
