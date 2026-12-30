import type { ProjectAutoTestExportField, ProjectAutoTestExportKey, TestResult, TestResultStep, TestcaseStep, TestcaseWrite } from "@qamelot/contracts";

/** Values currently available from a runner result. Extend this source map as runner metadata grows. */
export function testcaseExportValues(result: TestResult, steps: TestResultStep[]): Partial<TestcaseWrite> {
  return {
    title: result.title.trim() || result.shortName || result.fullName,
    steps: steps.map(toTestcaseStep),
    tags: result.tags,
    automationStatus: "automated",
    status: "actual",
    automatedTestName: result.fullName,
  };
}

export function testcaseExportPatch(
  result: TestResult,
  steps: TestResultStep[],
  fields: readonly ProjectAutoTestExportKey[],
): Partial<TestcaseWrite> {
  const values = testcaseExportValues(result, steps);
  const patch: Partial<TestcaseWrite> = {};
  for (const field of fields) {
    if (field.startsWith("customField:")) continue;
    const value = values[field as ProjectAutoTestExportField];
    if (value !== undefined) Object.assign(patch, { [field]: value });
  }
  return patch;
}

function toTestcaseStep(step: TestResultStep): TestcaseStep {
  return { action: step.name, steps: (step.steps ?? []).map(toTestcaseStep) };
}
