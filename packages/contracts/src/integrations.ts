import { z } from "zod";

export const integrationCategories = ["cicd", "tms", "tracker", "chat"] as const;
export type IntegrationCategory = (typeof integrationCategories)[number];

export const integrationSystems = [
  "github",
  "gitlab",
  "teamcity",
  "allure",
  "qase",
  "testrail",
  "testit",
  "qamelot",
  "jira",
  "asana",
  "slack",
] as const;
export type IntegrationSystem = (typeof integrationSystems)[number];

export type IntegrationFieldKind = "url" | "text" | "secret";

export type IntegrationField = {
  key: string;
  label: string;
  kind: IntegrationFieldKind;
  placeholder?: string;
  required?: boolean;
};

export type IntegrationTemplates = {
  run?: string;
  case?: string;
  result?: string;
  job?: string;
  issue?: string;
};

export type IntegrationSystemDef = {
  id: IntegrationSystem;
  category: IntegrationCategory;
  label: string;
  docsUrl: string;
  globalFields: IntegrationField[];
  projectFields: IntegrationField[];
  templates: IntegrationTemplates;
};

export const integrationNameLimit = 80;
export const integrationValueLimit = 2000;

const urlField = (placeholder: string, required = true): IntegrationField => ({
  key: "baseUrl",
  label: "Base URL",
  kind: "url",
  placeholder,
  required,
});

export const integrationCatalog: IntegrationSystemDef[] = [
  {
    id: "github",
    category: "cicd",
    label: "GitHub",
    docsUrl: "https://docs.github.com/en/rest",
    globalFields: [
      urlField("https://github.com"),
      {
        key: "apiUrl",
        label: "API URL",
        kind: "url",
        placeholder: "https://api.github.com",
        required: true,
      },
      { key: "token", label: "Token", kind: "secret", required: true },
    ],
    projectFields: [
      { key: "owner", label: "Owner", kind: "text", placeholder: "octocat", required: true },
      { key: "repository", label: "Repository", kind: "text", placeholder: "hello-world", required: true },
      { key: "workflow", label: "Workflow", kind: "text", placeholder: "ci.yml", required: true },
    ],
    templates: { job: "{baseUrl}/{owner}/{repository}/actions/runs" },
  },
  {
    id: "gitlab",
    category: "cicd",
    label: "GitLab",
    docsUrl: "https://docs.gitlab.com/ee/api/",
    globalFields: [urlField("https://gitlab.com"), { key: "token", label: "Token", kind: "secret", required: true }],
    projectFields: [
      { key: "projectId", label: "Project ID", kind: "text", placeholder: "12", required: true },
      { key: "projectPath", label: "Project path", kind: "text", placeholder: "group/project", required: true },
    ],
    templates: { job: "{baseUrl}/{projectPath}/-/pipelines" },
  },
  {
    id: "teamcity",
    category: "cicd",
    label: "TeamCity",
    docsUrl: "https://www.jetbrains.com/help/teamcity/rest/teamcity-rest-api-documentation.html",
    globalFields: [urlField("https://teamcity.example.com"), { key: "token", label: "Token", kind: "secret", required: true }],
    projectFields: [
      { key: "project", label: "Project", kind: "text", placeholder: "MyProject", required: true },
      { key: "jobId", label: "Build configuration ID", kind: "text", placeholder: "MyProject_Build", required: true },
    ],
    templates: { job: "{baseUrl}/buildConfiguration/{jobId}" },
  },
  {
    id: "allure",
    category: "tms",
    label: "Allure TestOps",
    docsUrl: "https://docs.qameta.io/allure-testops/",
    globalFields: [urlField("https://allure.example.com"), { key: "apiToken", label: "API token", kind: "secret", required: true }],
    projectFields: [{ key: "project", label: "Project ID", kind: "text", placeholder: "12", required: true }],
    templates: {
      run: "{baseUrl}/launch/{runId}",
      case: "{baseUrl}/project/{project}/test-cases/{caseId}",
      result: "{baseUrl}/launch/{runId}/tree/{resultId}",
    },
  },
  {
    id: "qase",
    category: "tms",
    label: "Qase",
    docsUrl: "https://developers.qase.io/",
    globalFields: [
      urlField("https://app.qase.io"),
      { key: "apiUrl", label: "API URL", kind: "url", placeholder: "https://api.qase.io", required: true },
      { key: "apiToken", label: "API token", kind: "secret", required: true },
    ],
    projectFields: [{ key: "project", label: "Project code", kind: "text", placeholder: "DEMO", required: true }],
    templates: {
      run: "{baseUrl}/run/{project}/dashboard/{runId}",
      case: "{baseUrl}/case/{project}-{caseId}",
      result: "{baseUrl}/run/{project}/dashboard/{runId}",
    },
  },
  {
    id: "testrail",
    category: "tms",
    label: "TestRail",
    docsUrl: "https://support.testrail.com/hc/en-us/articles/7077196481428-API-introduction",
    globalFields: [
      urlField("https://example.testrail.io"),
      { key: "username", label: "Username", kind: "text", placeholder: "qa@example.com", required: true },
      { key: "apiToken", label: "API token", kind: "secret", required: true },
    ],
    projectFields: [{ key: "project", label: "Project ID", kind: "text", placeholder: "1", required: true }],
    templates: {
      run: "{baseUrl}/index.php?/runs/view/{runId}",
      case: "{baseUrl}/index.php?/cases/view/{caseId}",
      result: "{baseUrl}/index.php?/tests/view/{resultId}",
    },
  },
  {
    id: "testit",
    category: "tms",
    label: "Test IT",
    docsUrl: "https://docs.testit.software/",
    globalFields: [urlField("https://testit.example.com"), { key: "apiToken", label: "API token", kind: "secret", required: true }],
    projectFields: [{ key: "project", label: "Project ID", kind: "text", placeholder: "3fa85f64-5717-4562-b3fc-2c963f66afa6", required: true }],
    templates: {
      run: "{baseUrl}/projects/{project}/test-plans/{runId}",
      case: "{baseUrl}/projects/{project}/tests/{caseId}",
      result: "{baseUrl}/projects/{project}/test-plans/{runId}",
    },
  },
  {
    id: "qamelot",
    category: "tms",
    label: "Qamelot",
    docsUrl: "",
    globalFields: [],
    projectFields: [],
    templates: {
      run: "/projects/{projectId}/runs/{runId}",
      case: "/projects/{projectId}/cases/{caseId}",
      result: "/projects/{projectId}/runs/{runId}/results/{resultId}",
    },
  },
  {
    id: "jira",
    category: "tracker",
    label: "Jira",
    docsUrl: "https://developer.atlassian.com/server/jira/platform/personal-access-token/",
    globalFields: [
      urlField("https://jira.example.com"),
      { key: "apiToken", label: "API token", kind: "secret", placeholder: "Personal access token", required: true },
    ],
    projectFields: [{ key: "projectKey", label: "Project key", kind: "text", placeholder: "QA", required: true }],
    templates: { issue: "{baseUrl}/browse/{issueKey}" },
  },
  {
    id: "asana",
    category: "tracker",
    label: "Asana",
    docsUrl: "https://developers.asana.com/docs",
    globalFields: [urlField("https://app.asana.com"), { key: "token", label: "Token", kind: "secret", required: true }],
    projectFields: [{ key: "project", label: "Project ID", kind: "text", placeholder: "1234567890", required: true }],
    templates: { issue: "{baseUrl}/0/{project}/{issueKey}" },
  },
  {
    id: "slack",
    category: "chat",
    label: "Slack",
    docsUrl: "https://api.slack.com/authentication/token-types",
    globalFields: [{ key: "token", label: "Bot token", kind: "secret", placeholder: "xoxb-...", required: true }],
    projectFields: [{ key: "channel", label: "Channel", kind: "text", placeholder: "C0123456789", required: true }],
    templates: {},
  },
];

export function integrationSystem(id: string): IntegrationSystemDef | null {
  return integrationCatalog.find((item) => item.id === id) ?? null;
}

export function isIntegrationSystem(value: string): value is IntegrationSystem {
  return (integrationSystems as readonly string[]).includes(value);
}

const fieldMapSchema = z.record(z.string().max(integrationValueLimit));

export const integrationWriteSchema = z.object({
  name: z.string().trim().min(1).max(integrationNameLimit),
  system: z.enum(integrationSystems),
  config: fieldMapSchema,
  secrets: fieldMapSchema.optional(),
  templates: z
    .object({
      run: z.string().max(integrationValueLimit).optional(),
      case: z.string().max(integrationValueLimit).optional(),
      result: z.string().max(integrationValueLimit).optional(),
      job: z.string().max(integrationValueLimit).optional(),
      issue: z.string().max(integrationValueLimit).optional(),
    })
    .optional(),
});

export const integrationSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  system: z.enum(integrationSystems),
  category: z.enum(integrationCategories),
  config: fieldMapSchema,
  secretsSet: z.record(z.boolean()),
  templates: z.object({
    run: z.string().optional(),
    case: z.string().optional(),
    result: z.string().optional(),
    job: z.string().optional(),
    issue: z.string().optional(),
  }),
});

export const integrationListSchema = z.object({
  integrations: z.array(integrationSchema),
});

export const projectIntegrationWriteSchema = z.object({
  config: fieldMapSchema,
});

export const projectIntegrationSchema = z.object({
  projectId: z.number().int().positive(),
  integrationId: z.string().uuid(),
  name: z.string(),
  system: z.enum(integrationSystems),
  category: z.enum(integrationCategories),
  config: fieldMapSchema,
  globalConfig: fieldMapSchema.default({}),
  templates: z
    .object({
      run: z.string().optional(),
      case: z.string().optional(),
      result: z.string().optional(),
      job: z.string().optional(),
      issue: z.string().optional(),
    })
    .default({}),
});

export const projectIntegrationListSchema = z.object({
  integrations: z.array(projectIntegrationSchema),
});

export const integrationCheckSchema = z.object({
  ok: z.boolean(),
  reason: z.string(),
});

export const integrationCheckWriteSchema = z.object({
  system: z.enum(integrationSystems).optional(),
  config: fieldMapSchema.optional(),
  secrets: fieldMapSchema.optional(),
  project: fieldMapSchema.optional(),
});

export type IntegrationWrite = z.infer<typeof integrationWriteSchema>;
export type IntegrationRecord = z.infer<typeof integrationSchema>;
export type ProjectIntegrationWrite = z.infer<typeof projectIntegrationWriteSchema>;
export type ProjectIntegrationRecord = z.infer<typeof projectIntegrationSchema>;
export type IntegrationCheck = z.infer<typeof integrationCheckSchema>;
export type IntegrationCheckWrite = z.infer<typeof integrationCheckWriteSchema>;

export function categoryLabel(category: IntegrationCategory): string {
  if (category === "cicd") {
    return "CI/CD";
  }
  if (category === "tms") {
    return "TMS";
  }
  if (category === "tracker") {
    return "Task trackers";
  }
  return "Chats";
}

export function splitSystemFields(
  system: IntegrationSystemDef,
  values: Record<string, string>,
): { config: Record<string, string>; secrets: Record<string, string> } {
  const config: Record<string, string> = {};
  const secrets: Record<string, string> = {};
  for (const field of system.globalFields) {
    const value = values[field.key]?.trim() ?? "";
    if (field.kind === "secret") {
      secrets[field.key] = value;
    } else {
      config[field.key] = value;
    }
  }
  return { config, secrets };
}

export function mergeSecrets(
  previous: Record<string, string>,
  next: Record<string, string> | undefined,
): Record<string, string> {
  const merged = { ...previous };
  if (!next) {
    return merged;
  }
  for (const [key, value] of Object.entries(next)) {
    if (value.trim() !== "") {
      merged[key] = value.trim();
    }
  }
  return merged;
}

export function missingRequiredFields(
  fields: IntegrationField[],
  values: Record<string, string>,
  secretsAlreadySet: Record<string, boolean> = {},
): string[] {
  return fields
    .filter((field) => field.required)
    .filter((field) => {
      const value = values[field.key]?.trim() ?? "";
      if (field.kind === "secret") {
        return value === "" && secretsAlreadySet[field.key] !== true;
      }
      return value === "";
    })
    .map((field) => field.label);
}

export function publicSecretsSet(
  system: IntegrationSystemDef,
  secrets: Record<string, string>,
): Record<string, boolean> {
  const flags: Record<string, boolean> = {};
  for (const field of system.globalFields) {
    if (field.kind === "secret") {
      flags[field.key] = Boolean(secrets[field.key]);
    }
  }
  return flags;
}

export function defaultTemplates(system: IntegrationSystemDef): IntegrationTemplates {
  return { ...system.templates };
}

export function fillIntegrationTemplate(template: string, values: Record<string, string>): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_, key: string) => values[key] ?? "");
}

export function gitlabProjectRef(project: Record<string, string>): string {
  return project.projectId?.trim() || project.projectPath?.trim() || "";
}

export function projectIntegrationHasValues(config: Record<string, string>): boolean {
  return Object.values(config).some((value) => value.trim() !== "");
}

export function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}
