// Existing testruns remain the runner-facing launches. A TMS plan owns its own
// snapshots and history, so reruns and manual corrections never rewrite CI data.
export const testRunMigration = {
  id: "022_tms_runs",
  statements: [
    `CREATE TABLE tms_runs (
       id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
       project_id integer NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
       name text NOT NULL, description text NOT NULL DEFAULT '',
       closed boolean NOT NULL DEFAULT false,
       created_at timestamptz NOT NULL DEFAULT now(),
       updated_at timestamptz NOT NULL DEFAULT now(),
       UNIQUE(project_id, id)
     )`,
    `CREATE TABLE tms_run_cases (
       run_id uuid NOT NULL REFERENCES tms_runs(id) ON DELETE CASCADE,
       case_id uuid NOT NULL, position integer NOT NULL, snapshot jsonb NOT NULL,
       PRIMARY KEY(run_id, case_id)
     )`,
    `CREATE TABLE tms_run_events (
       seq bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
       id uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
       run_id uuid NOT NULL, case_id uuid NOT NULL,
       status text NOT NULL CHECK (status IN ('pending','passed','failed','unstable','skipped')),
       comment text NOT NULL DEFAULT '', author text NOT NULL,
       created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
       launch_id text, result_id uuid REFERENCES test_results(id) ON DELETE SET NULL,
       FOREIGN KEY (run_id, case_id) REFERENCES tms_run_cases(run_id, case_id) ON DELETE CASCADE
     )`,
    `CREATE INDEX tms_event_latest ON tms_run_events(run_id, case_id, seq DESC) INCLUDE (status)`,
    `CREATE INDEX tms_event_result ON tms_run_events(result_id) WHERE result_id IS NOT NULL`,
    `CREATE UNIQUE INDEX tms_launch_per_case ON tms_run_events(run_id, case_id, launch_id)
       WHERE result_id IS NOT NULL`,
    `ALTER TABLE testruns ADD COLUMN tms_run_id uuid,
       ADD FOREIGN KEY (project_id, tms_run_id) REFERENCES tms_runs(project_id, id)
       ON DELETE SET NULL (tms_run_id)`,
    `CREATE INDEX testruns_tms_run ON testruns(tms_run_id) WHERE tms_run_id IS NOT NULL`,
    // Both paths (linking an existing launch and finishing a new one) publish
    // inside the same transaction. The highest severity represents all variants.
    `CREATE FUNCTION publish_launch_results() RETURNS trigger LANGUAGE plpgsql AS $$
     BEGIN
       UPDATE tms_runs SET updated_at = clock_timestamp()
       WHERE id = NEW.tms_run_id AND project_id = NEW.project_id AND NOT closed;
       IF NOT FOUND THEN RETURN NEW; END IF;

       WITH variants AS (
         SELECT r.case_id, r.id,
           CASE WHEN r.status = 'FAILURE' THEN 4
                WHEN r.status = 'SKIPPED' THEN 2
                WHEN EXISTS (SELECT 1 FROM test_result_retries a
                             WHERE a.result_id = r.id AND a.status = 'FAILURE') THEN 3
                ELSE 1 END AS severity
         FROM test_results r
         JOIN tms_run_cases c ON c.run_id = NEW.tms_run_id AND c.case_id = r.case_id
         WHERE r.project_id = NEW.project_id AND r.test_run_id = NEW.id
           AND r.status IN ('SUCCESS','FAILURE','SKIPPED')
       )
       INSERT INTO tms_run_events(run_id, case_id, status, author, launch_id, result_id)
         SELECT DISTINCT ON (case_id) NEW.tms_run_id, case_id,
           (ARRAY['passed','skipped','unstable','failed'])[severity], 'CI', NEW.id, id
         FROM variants ORDER BY case_id, severity DESC, id
       ON CONFLICT DO NOTHING;
       RETURN NEW;
     END;
     $$`,
    `CREATE TRIGGER publish_launch_results AFTER UPDATE OF status, tms_run_id ON testruns
       FOR EACH ROW WHEN (NEW.tms_run_id IS NOT NULL
         AND NEW.status IN ('FINISHED','ERROR','CANCELED')
         AND (OLD.status IS DISTINCT FROM NEW.status OR OLD.tms_run_id IS DISTINCT FROM NEW.tms_run_id))
       EXECUTE FUNCTION publish_launch_results()`,
  ],
};
