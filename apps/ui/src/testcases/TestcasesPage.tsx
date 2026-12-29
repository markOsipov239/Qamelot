import { Box, LinearProgress, Stack, Typography } from "@mui/material";
import { canEditTms, canViewProject, defaultTestcaseFieldSections, type TestcaseSection, type TestcaseStepTemplateWrite } from "@qamelot/contracts";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";

import { fetchProjects, fetchTestcase } from "../api";
import { DataError } from "../DataError";
import type { AppUser } from "../user/user";
import { CaseDetail } from "./CaseDetail";
import { CaseTreePanel } from "./CaseTreePanel";
import { sectionPath } from "./caseTree";
import { SectionEditDialog } from "./SectionEditDialog";
import { createTestcase, deleteSection, deleteTestcase, fetchCaseIndexPage, fetchRootSettings, fetchSections, fetchStepTemplates, moveTestcase, moveTestcaseSection, saveRootSettings, saveSection, saveStepTemplate, updateTestcase } from "./caseApi";

function nextPlaceholderName(base: string, names: string[]) {
  const existing = new Set(names.map((name) => name.trim().toLowerCase()));
  if (!existing.has(base.toLowerCase())) return base;
  let suffix = 2;
  while (existing.has(`${base} ${suffix}`.toLowerCase())) suffix++;
  return `${base} ${suffix}`;
}

function sectionSubtreeIds(sectionId: string, sections: Map<string, TestcaseSection>) {
  const children = new Map<string, string[]>();
  for (const section of sections.values()) {
    if (section.parentId) children.set(section.parentId, [...(children.get(section.parentId) ?? []), section.id]);
  }
  const result: string[] = [];
  const visit = (id: string) => {
    if (result.includes(id)) return;
    result.push(id);
    for (const childId of children.get(id) ?? []) visit(childId);
  };
  visit(sectionId);
  return result;
}

function sectionLabel(section: TestcaseSection, sections: Map<string, TestcaseSection>) {
  const names = [section.name];
  for (let parentId = section.parentId; parentId; parentId = sections.get(parentId)?.parentId ?? null) {
    const parent = sections.get(parentId);
    if (!parent) break;
    names.push(parent.name);
  }
  return names.reverse().join(" / ");
}

export function TestcasesPage({ user, projectId, caseId, search, onNavigate }: {
  user: AppUser;
  projectId: number;
  caseId?: string;
  search: string;
  onNavigate: (href: string) => void;
}) {
  const client = useQueryClient();
  const params = new URLSearchParams(search);
  const selectedId = caseId ?? params.get("case") ?? undefined;
  const selectedSection = params.get("section") || null;
  const standalone = Boolean(caseId);
  const editable = canEditTms(user.access, projectId);
  const [caseSearch, setCaseSearch] = useState("");
  const filter = useDeferredValue(caseSearch.trim());
  const [openedSections, setOpenedSections] = useState(new Set<string>());
  const [rootExpanded, setRootExpanded] = useState(true);
  const [sectionToEnsure, setSectionToEnsure] = useState<string | null>(null);
  const sectionLoads = useRef(new Set<string>());
  const projectSettings = useQuery({ queryKey: ["projects"], queryFn: fetchProjects, retry: false });
  const sectionsQuery = useQuery({ queryKey: ["case-sections", projectId], queryFn: () => fetchSections(projectId), retry: false });
  const rootSettings = useQuery({ queryKey: ["testcase-root-settings", projectId], queryFn: () => fetchRootSettings(projectId), retry: false });
  const stepTemplates = useQuery({ queryKey: ["case-step-templates", projectId], queryFn: () => fetchStepTemplates(projectId), enabled: editable, retry: false });
  const detail = useQuery({
    queryKey: ["testcase", projectId, selectedId],
    queryFn: () => fetchTestcase(projectId, selectedId!),
    enabled: Boolean(selectedId), retry: false,
  });
  const sections = useMemo(() => new Map((sectionsQuery.data ?? []).map((item) => [item.id, item])), [sectionsQuery.data]);
  const expandedIds = useMemo(() => [...sections.keys()].filter((id) => openedSections.has(id)), [sections, openedSections]);
  const expandedKey = expandedIds.join(",");
  const cases = useInfiniteQuery({
    queryKey: ["case-index", projectId, filter, rootExpanded, expandedKey],
    queryFn: ({ pageParam }) => fetchCaseIndexPage(projectId, {
      search: filter, expandedSectionIds: expandedIds, rootExpanded, offset: pageParam, limit: 100,
    }),
    initialPageParam: 0,
    getNextPageParam: (last) => last.nextOffset ?? undefined,
    enabled: !standalone && Boolean(sectionsQuery.data), retry: false,
  });
  const caseCounts = useQuery({
    queryKey: ["case-counts", projectId],
    queryFn: () => fetchCaseIndexPage(projectId, {
      search: "", expandedSectionIds: [], rootExpanded: false, offset: 0, limit: 1,
    }),
    retry: false,
  });
  const loadedCases = useMemo(() => cases.data?.pages.flatMap((page) => page.cases) ?? [], [cases.data]);
  const directCounts = cases.data?.pages[0]?.directCounts ?? {};
  const lastPage = cases.data?.pages.at(-1);
  useEffect(() => {
    if (!sectionToEnsure || standalone || cases.isFetching || !cases.data || sectionLoads.current.has(sectionToEnsure)) return;
    const subtree = new Set(sectionSubtreeIds(sectionToEnsure, sections));
    const total = [...subtree].reduce((count, id) => count + (caseCounts.data?.directCounts[id] ?? 0), 0);
    const loaded = cases.data.pages.some((page) => page.cases.some((item) => item.sectionId && subtree.has(item.sectionId)));
    if (!total || loaded || !cases.hasNextPage) {
      setSectionToEnsure(null);
      return;
    }
    sectionLoads.current.add(sectionToEnsure);
    void cases.fetchNextPage().then((result) => {
      sectionLoads.current.delete(sectionToEnsure);
      if (result.isFetchNextPageError) setSectionToEnsure((current) => current === sectionToEnsure ? null : current);
    }).catch(() => {
      sectionLoads.current.delete(sectionToEnsure);
      setSectionToEnsure((current) => current === sectionToEnsure ? null : current);
    });
  }, [sectionToEnsure, standalone, cases.isFetching, cases.data, cases.hasNextPage, sections, caseCounts.data]);
  useEffect(() => {
    const selectedDetail = detail.data;
    const target = selectedSection ?? (selectedDetail && selectedDetail.id === selectedId ? selectedDetail.sectionId : null);
    if (!target || !sections.has(target)) return;
    const path = sectionPath(sections, target).map((section) => section.id);
    setOpenedSections((previous) => {
      if (path.every((id) => previous.has(id))) return previous;
      return new Set([...previous, ...path]);
    });
    setRootExpanded(true);
  }, [selectedId, selectedSection, detail.data, sections]);
  const project = projectSettings.data?.find((item) => item.id === projectId);
  const [error, setError] = useState<string>();
  const [editingSectionId, setEditingSectionId] = useState<string | null | undefined>(undefined);
  const refresh = async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: ["case-index", projectId] }),
      client.invalidateQueries({ queryKey: ["case-counts", projectId] }),
      client.invalidateQueries({ queryKey: ["case-sections", projectId] }),
      client.invalidateQueries({ queryKey: ["testcase-root-settings", projectId] }),
      client.invalidateQueries({ queryKey: ["testcase", projectId] }),
      client.invalidateQueries({ queryKey: ["case-step-templates", projectId] }),
    ]);
  };
  const update = useMutation({
    mutationFn: ({ id, draft }: { id: string; draft: Parameters<typeof updateTestcase>[2] }) => updateTestcase(projectId, id, draft),
    onSuccess: (item) => {
      setError(undefined);
      client.setQueryData(["testcase", projectId, item.id], item);
      void client.invalidateQueries({ queryKey: ["case-index", projectId] });
      void client.invalidateQueries({ queryKey: ["case-counts", projectId] });
    },
    onError: (issue) => setError(issue.message),
  });
  const updateStepTemplate = useMutation({
    mutationFn: ({ draft, id }: { draft: TestcaseStepTemplateWrite; id?: string }) => saveStepTemplate(projectId, draft, id),
    onSuccess: async () => { setError(undefined); await refresh(); },
    onError: (issue) => setError(issue.message),
  });
  const remove = useMutation({
    mutationFn: () => deleteTestcase(projectId, selectedId!),
    onSuccess: async () => { await refresh(); onNavigate(`/projects/${projectId}/testcases`); },
    onError: (issue) => setError(issue.message),
  });
  const addSection = useMutation({
    mutationFn: (draft: Parameters<typeof saveSection>[1]) => saveSection(projectId, draft),
    onSuccess: refresh,
    onError: (issue) => setError(issue.message),
  });
  const setRootSettings = useMutation({
    mutationFn: (settings: { name: string; prefix: string | null }) => saveRootSettings(projectId, settings),
    onSuccess: async (result) => {
      client.setQueryData(["testcase-root-settings", projectId], result);
      await client.invalidateQueries({ queryKey: ["testcase-root-settings", projectId] });
      setError(undefined);
    },
    onError: (issue) => setError(issue.message),
  });
  const move = useMutation({
    mutationFn: ({ caseId: movedId, sectionId, beforeCaseId }: { caseId: string; sectionId: string | null; beforeCaseId?: string }) =>
      moveTestcase(projectId, { caseId: movedId, sectionId, beforeCaseId }),
    onSuccess: async (item) => {
      client.setQueryData(["testcase", projectId, item.id], item);
      await client.invalidateQueries({ queryKey: ["case-index", projectId] });
      await client.invalidateQueries({ queryKey: ["case-counts", projectId] });
    },
    onError: (issue) => setError(issue.message),
  });

  if (!canViewProject(user.access, projectId)) return <Typography>This page is available to a project member.</Typography>;
  const root = `/projects/${projectId}/testcases`;
  const choose = (id: string) => {
    const next = new URLSearchParams(search);
    next.set("case", id);
    next.delete("section");
    const query = next.toString();
    onNavigate(query ? `${root}?${query}` : root);
  };
  const chooseSection = (id: string | null) => {
    const next = new URLSearchParams(search);
    if (id) next.set("section", id); else next.delete("section");
    onNavigate(next.size ? `${root}?${next}` : root);
  };
  const createSectionAt = (parentId: string | null) => addSection.mutateAsync({
    name: nextPlaceholderName("New section", (sectionsQuery.data ?? [])
      .filter((section) => section.parentId === parentId).map((section) => section.name)),
    parentId,
  });
  const createCaseIn = async (sectionId: string | null) => {
    try {
      const item = await createTestcase(projectId, {
        title: nextPlaceholderName("New testcase", loadedCases
          .filter((testcase) => testcase.sectionId === sectionId).map((testcase) => testcase.title)),
        sectionId,
        description: "", team: "", source: "qamelot", externalUrl: "", externalId: "",
        automationStatus: "manual", status: "draft", automatedTestName: "", preconditions: "", tags: [], steps: [], customFields: {},
      });
      await refresh();
      return item;
    } catch (issue) {
      if (issue instanceof Error) setError(issue.message);
      throw issue;
    }
  };
  const effectivePrefixFor = (id: string | null) => {
    let current = id ? sections.get(id) : undefined;
    while (current) {
      if (current.caseKeyPrefix) return current.caseKeyPrefix;
      current = current.parentId ? sections.get(current.parentId) : undefined;
    }
    return rootSettings.data?.prefix ?? "TC";
  };
  const editingSection = typeof editingSectionId === "string" ? sections.get(editingSectionId) ?? null : null;
  const sectionIdsToRemove = editingSection ? sectionSubtreeIds(editingSection.id, sections) : [];
  const sectionsToRemove = new Set(sectionIdsToRemove);
  const casesToRemove = editingSection
    ? sectionIdsToRemove.reduce((count, id) => count + (caseCounts.data?.directCounts[id] ?? 0), 0)
    : 0;
  const migrationDestinations = [
    { id: null, label: rootSettings.data?.name ?? "All cases" },
    ...[...sections.values()].filter((item) => !sectionsToRemove.has(item.id))
      .map((item) => ({ id: item.id, label: sectionLabel(item, sections) })),
  ];
  const saveSectionDialog = async (draft: { name: string; prefix: string | null }) => {
    try {
      if (editingSectionId === null) {
        await setRootSettings.mutateAsync(draft);
      } else {
        const current = editingSectionId ? sections.get(editingSectionId) : undefined;
        if (!current) throw new Error("Section not found");
        await saveSection(projectId, { name: draft.name, parentId: current.parentId, caseKeyPrefix: draft.prefix }, current.id);
        await refresh();
      }
      setError(undefined);
    } catch (issue) {
      if (issue instanceof Error) setError(issue.message);
      throw issue;
    }
  };
  const deleteSectionFromDialog = async (input: { destinationSectionId: string | null; deleteCases: boolean }) => {
    if (!editingSectionId) throw new Error("Root section cannot be deleted");
    try {
      await deleteSection(projectId, editingSectionId, input);
      await refresh();
      setError(undefined);
      setEditingSectionId(undefined);
      onNavigate(root);
    } catch (issue) {
      if (issue instanceof Error) setError(issue.message);
      throw issue;
    }
  };

  return (
    <Stack spacing={1.5} sx={{ flex: 1, minHeight: 0 }}>
      <Stack direction="row" alignItems="center" gap={1}>
        <Typography variant="h5" component="h1" sx={{ flex: 1 }}>Test cases</Typography>
      </Stack>
      {(cases.isLoading || sectionsQuery.isLoading) && <LinearProgress />}
      {cases.error && <DataError message={cases.error.message} />}
      {caseCounts.error && <DataError message={caseCounts.error.message} />}
      {projectSettings.error && <DataError message={projectSettings.error.message} />}
      {sectionsQuery.error && <DataError message={sectionsQuery.error.message} />}
      {rootSettings.error && <DataError message={rootSettings.error.message} />}
      {stepTemplates.error && <DataError message={stepTemplates.error.message} />}
      {detail.error && <DataError message={detail.error.message} />}
      {error && <DataError message={error} />}
      {sectionsQuery.data && (
        <Box sx={{ display: "flex", flex: 1, minHeight: 0, border: 1, borderColor: "divider", borderRadius: 1, overflow: "hidden" }}>
          {!standalone && <Box sx={{ display: "flex", minHeight: 0, width: { xs: "45%", md: "38%" }, minWidth: 250, borderRight: 1, borderColor: "divider" }}>
            <CaseTreePanel cases={loadedCases} sections={sections} directCounts={directCounts}
              search={caseSearch} filter={filter} onSearchChange={setCaseSearch} openedSections={openedSections}
              rootExpanded={rootExpanded} onOpenChange={setOpenedSections} onRootExpandedChange={setRootExpanded}
              hasMore={Boolean(cases.hasNextPage)} loadingMore={cases.isFetchingNextPage}
              onLoadMore={() => { void cases.fetchNextPage(); }}
              onEnsureSectionLoaded={setSectionToEnsure}
              partialSectionId={lastPage?.partialSectionId ?? null} partialRoot={lastPage?.partialRoot ?? false}
              nextCaseId={lastPage?.nextCaseId ?? null} nextSectionId={lastPage?.nextSectionId ?? null}
              rootName={rootSettings.data?.name ?? "All cases"}
              rootPrefix={rootSettings.data?.prefix ?? null}
              selectedId={selectedId} sectionId={selectedSection} canMove={editable && !filter} canCreate={editable}
              onSelect={choose} onSection={chooseSection}
              onMove={(caseId, sectionId, beforeCaseId) => move.mutate({ caseId, sectionId, beforeCaseId })}
              onMoveSection={async (sectionId, parentId, beforeSectionId) => {
                try {
                  await moveTestcaseSection(projectId, { sectionId, parentId, beforeSectionId });
                  await refresh();
                } catch (issue) {
                  if (issue instanceof Error) setError(issue.message);
                  throw issue;
                }
              }}
              onCreateSection={createSectionAt}
              onCreateCase={createCaseIn}
              onEditSection={setEditingSectionId}
              onCloneCase={async (id) => {
                try {
                  const item = await fetchTestcase(projectId, id);
                  await createTestcase(projectId, {
                    title: `${item.title.slice(0, 493)} [copy]`,
                    description: item.description,
                    team: item.team,
                    source: item.source,
                    externalUrl: item.externalUrl,
                    externalId: item.externalId,
                    automationStatus: item.automationStatus,
                    status: "draft",
                    automatedTestName: item.automatedTestName,
                    sectionId: item.sectionId,
                    preconditions: item.preconditions,
                    steps: item.steps,
                    tags: item.tags,
                    customFields: item.customFields,
                  });
                  await refresh();
                } catch (issue) {
                  if (issue instanceof Error) setError(issue.message);
                  throw issue;
                }
              }}
            />
          </Box>}
          <Box sx={{ flex: 1, minWidth: 0, overflow: "auto", p: 2 }}>
            {detail.data ? <CaseDetail item={detail.data} standalone={standalone} sections={sections}
                stepTemplates={stepTemplates.data ?? []} stepTemplatesLoading={stepTemplates.isLoading}
                onSaveStepTemplate={(draft, id) => updateStepTemplate.mutateAsync({ draft, id })}
                fieldSections={project?.testcaseFieldSections ?? defaultTestcaseFieldSections}
                customFields={project?.testcaseCustomFields ?? []}
                teamOptions={project?.testcaseTeamOptions ?? []}
                tagOptions={project?.testcaseTagOptions ?? []}
                rootName={rootSettings.data?.name ?? "All cases"} editable={editable} saving={update.isPending}
                onUpdate={async (draft) => {
                  setError(undefined);
                  if (selectedId) await update.mutateAsync({ id: selectedId, draft });
                }} onRemove={() => remove.mutate()} onNavigate={onNavigate} onSection={chooseSection} />
              : <Stack sx={{ height: "100%", alignItems: "center", justifyContent: "center" }} color="text.secondary">
                <Typography>{selectedId ? "Loading test case…" : "Select a test case from the tree"}</Typography>
              </Stack>}
          </Box>
        </Box>
      )}
      <SectionEditDialog key={editingSectionId ?? "root"} open={editingSectionId !== undefined}
        section={editingSection} rootName={rootSettings.data?.name ?? "All cases"} rootPrefix={rootSettings.data?.prefix ?? null}
        effectivePrefix={effectivePrefixFor(editingSection?.id ?? null)} destinations={migrationDestinations}
        caseCount={casesToRemove} sectionCount={sectionIdsToRemove.length} editable={editable}
        onSave={saveSectionDialog} onDelete={deleteSectionFromDialog} onClose={() => setEditingSectionId(undefined)} />
    </Stack>
  );
}
