import { Box, Button, IconButton, InputAdornment, ListItemButton, Stack, TextField, Tooltip, Typography } from "@mui/material";
import type { Testcase, TestcaseIndexItem, TestcaseSection } from "@qamelot/contracts";
import { Bot, ChevronsDownUp, ChevronsUpDown, Copy, FilePlus2, Folder, FolderOpen, FolderPlus, Hand, Pencil, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";

import { buildCaseTree, sectionPath } from "./caseTree";
import { TestcaseStatusIcon } from "./TestcaseStatus";

const rowHeight = 38;

export function CaseTreePanel({ cases, sections, directCounts, search, filter, onSearchChange, openedSections, rootExpanded,
  onOpenChange, onRootExpandedChange, hasMore, loadingMore, onLoadMore, partialSectionId, partialRoot,
  nextCaseId, nextSectionId, onEnsureSectionLoaded, selectedId, sectionId, canMove, canCreate, onSelect, onSection, onMove,
  onMoveSection, onCreateSection, onCreateCase, onCloneCase, onEditSection, rootName, rootPrefix, }: {
  cases: TestcaseIndexItem[];
  sections: Map<string, TestcaseSection>;
  directCounts: Record<string, number>;
  search: string;
  filter: string;
  onSearchChange: (value: string) => void;
  openedSections: Set<string>;
  rootExpanded: boolean;
  onOpenChange: (ids: Set<string>) => void;
  onRootExpandedChange: (expanded: boolean) => void;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  partialSectionId: string | null;
  partialRoot: boolean;
  nextCaseId: string | null;
  nextSectionId: string | null;
  onEnsureSectionLoaded: (id: string) => void;
  rootName: string;
  rootPrefix: string | null;
  selectedId?: string;
  sectionId: string | null;
  canMove: boolean;
  canCreate: boolean;
  onSelect: (id: string) => void;
  onSection: (id: string | null) => void;
  onMove: (caseId: string, sectionId: string | null, beforeCaseId?: string) => void;
  onMoveSection: (sectionId: string, parentId: string | null, beforeSectionId?: string) => Promise<void>;
  onCreateSection: (parentId: string | null) => Promise<TestcaseSection>;
  onCreateCase: (sectionId: string | null) => Promise<Testcase>;
  onCloneCase: (id: string) => Promise<void>;
  onEditSection: (id: string | null) => void;
}) {
  const collapsed = useMemo(() => {
    const result = new Set([...sections.keys()].filter((id) => !openedSections.has(id)));
    if (!rootExpanded) result.add("__root__");
    return result;
  }, [sections, openedSections, rootExpanded]);
  const collapsedRef = useRef(collapsed);
  collapsedRef.current = collapsed;
  const tree = useMemo(() => buildCaseTree(sections, cases, directCounts, filter, collapsed), [sections, cases, directCounts, filter, collapsed]);
  const displayRows = useMemo(() => {
    if (!hasMore) return tree.rows;
    let position = 0;
    for (let index = tree.rows.length - 1; index >= 0; index--) {
      if (tree.rows[index]?.kind === "case") { position = index + 1; break; }
    }
    return [...tree.rows.slice(0, position), { kind: "more" as const }, ...tree.rows.slice(position)];
  }, [tree.rows, hasMore]);
  const list = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState(0);
  const [height, setHeight] = useState(600);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [draggedSectionId, setDraggedSectionId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const setCollapsed = (change: (previous: Set<string>) => Set<string>) => {
    const previous = collapsedRef.current;
    const next = change(previous);
    if (next === previous) return;
    collapsedRef.current = next;
    onOpenChange(new Set([...sections.keys()].filter((id) => !next.has(id))));
    onRootExpandedChange(!next.has("__root__"));
  };
  const childrenByParent = useMemo(() => {
    const children = new Map<string | null, TestcaseSection[]>();
    for (const section of sections.values()) {
      children.set(section.parentId, [...(children.get(section.parentId) ?? []), section]);
    }
    return children;
  }, [sections]);
  const start = Math.max(0, Math.floor(top / rowHeight) - 6);
  const end = Math.ceil((top + height) / rowHeight) + 6;

  useEffect(() => {
    const element = list.current!;
    const observer = new ResizeObserver(() => setHeight(element.clientHeight));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const selectedIndex = displayRows.findIndex((row) => sectionId
    ? row.kind === "section" && row.item.id === sectionId
    : selectedId ? row.kind === "case" && row.item.id === selectedId : false);
  useEffect(() => {
    const element = list.current!;
    const position = selectedIndex * rowHeight;
    if (selectedIndex < 0 || filter) element.scrollTop = 0;
    else if (position < element.scrollTop || position + rowHeight > element.scrollTop + element.clientHeight) {
      element.scrollTop = Math.max(0, position - element.clientHeight / 2);
    }
  }, [selectedId, selectedIndex, filter]);

  const toggle = (id: string) => {
    setCollapsed((previous) => {
      const next = new Set(previous);
      if (next.has(id)) {
        next.delete(id);
        if (id !== "__root__") onEnsureSectionLoaded(id);
      } else next.add(id);
      return next;
    });
  };
  const sectionDescendants = (parentId: string | null) => {
    const result: string[] = [];
    const pending = [...(childrenByParent.get(parentId) ?? [])];
    while (pending.length) {
      const current = pending.pop()!;
      result.push(current.id);
      pending.push(...(childrenByParent.get(current.id) ?? []));
    }
    return result;
  };
  const toggleDescendants = (parentId: string | null) => {
    const ids = [parentId ?? "__root__", ...sectionDescendants(parentId)];
    setCollapsed((previous) => {
      const shouldCollapse = ids.some((id) => !previous.has(id));
      const next = new Set(previous);
      for (const id of ids) {
        if (shouldCollapse) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  };
  const beginDrag = (event: DragEvent<HTMLElement>, id: string) => {
    if (!canMove) return;
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", id);
    setDraggedId(id);
  };
  const beginSectionDrag = (event: DragEvent<HTMLElement>, id: string) => {
    if (!canMove) return;
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", id);
    event.dataTransfer.setData("application/x-qamelot-section", id);
    setDraggedSectionId(id);
  };
  const acceptDrop = (event: DragEvent<HTMLElement>, targetSection: string | null, beforeCaseId?: string) => {
    if (!canMove) return;
    event.preventDefault();
    const sourceId = event.dataTransfer.getData("text/plain") || draggedId;
    if (sourceId && sourceId !== beforeCaseId) onMove(sourceId, targetSection, beforeCaseId);
    setDraggedId(null);
    setDropTarget(null);
  };
  const allowDrop = (event: DragEvent<HTMLElement>, target: string) => {
    if (!canMove || !draggedId) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    setDropTarget(target);
  };
  const caseDropSide = (event: DragEvent<HTMLElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    return event.clientY < bounds.top + bounds.height / 2 ? "before" : "after";
  };
  const dropOnCase = (event: DragEvent<HTMLElement>, item: TestcaseIndexItem) => {
    if (draggedSectionId) return;
    const siblings = cases.filter((candidate) => candidate.sectionId === item.sectionId);
    const index = siblings.findIndex((candidate) => candidate.id === item.id);
    const beforeCaseId = caseDropSide(event) === "before" ? item.id
      : siblings[index + 1]?.id ?? (cases.at(-1)?.id === item.id && nextSectionId === item.sectionId ? nextCaseId ?? undefined : undefined);
    acceptDrop(event, item.sectionId, beforeCaseId);
  };
  const sectionDropSide = (event: DragEvent<HTMLElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const relativeY = (event.clientY - bounds.top) / bounds.height;
    return relativeY < 0.25 ? "before" : relativeY > 0.75 ? "after" : "inside";
  };
  const dropOnSection = async (event: DragEvent<HTMLElement>, item?: TestcaseSection) => {
    if (draggedSectionId) {
      event.preventDefault();
      const sourceId = event.dataTransfer.getData("application/x-qamelot-section") || draggedSectionId;
      if (sourceId !== item?.id) {
        const position = item ? sectionDropSide(event) : "inside";
        let parentId = position === "inside" ? item?.id ?? null : item?.parentId ?? null;
        let beforeSectionId: string | undefined;
        if (item && position === "before") beforeSectionId = item.id;
        if (item && position === "after") {
          const siblings = childrenByParent.get(item.parentId) ?? [];
          const index = siblings.findIndex((section) => section.id === item.id);
          beforeSectionId = siblings.slice(index + 1).find((section) => section.id !== sourceId)?.id;
        }
        try {
          await onMoveSection(sourceId, parentId, beforeSectionId);
          setCollapsed((previous) => {
            const next = new Set(previous);
            for (const section of sectionPath(sections, parentId)) next.delete(section.id);
            return next;
          });
        } catch { /* parent surfaces the request error */ }
      }
      setDraggedSectionId(null);
      setDropTarget(null);
      return;
    }
    if (!item) {
      acceptDrop(event, null);
      return;
    }
    if (draggedId) acceptDrop(event, item.id);
  };
  const endDrag = () => { setDraggedId(null); setDraggedSectionId(null); setDropTarget(null); };
  const startCreate = async (kind: "section" | "case", parentId: string | null) => {
    try {
      if (kind === "section") {
        const item = await onCreateSection(parentId);
        setCollapsed((previous) => {
          const next = new Set(previous);
          next.delete(parentId ?? "__root__");
          next.delete(item.id);
          return next;
        });
        onSection(item.id);
      } else {
        const item = await onCreateCase(parentId);
        setCollapsed((previous) => {
          const next = new Set(previous);
          next.delete(parentId ?? "__root__");
          return next;
        });
        onSelect(item.id);
      }
    } catch { /* parent surfaces the request error */ }
  };
  const cloneCase = async (id: string) => {
    try {
      await onCloneCase(id);
    } catch { /* parent surfaces the request error */ }
  };
  return (
    <Stack sx={{ flex: 1, minWidth: 0, minHeight: 0, height: "100%", overflow: "hidden", border: 1, borderColor: "divider", borderRadius: 1 }}>
      <Box sx={{ p: 1.25 }}>
        <TextField fullWidth size="small" placeholder="Search cases and sections" value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          slotProps={{
            htmlInput: { "aria-label": "Search cases and sections" },
            input: {
              startAdornment: <InputAdornment position="start"><Search size={16} /></InputAdornment>,
              endAdornment: search && <IconButton size="small" aria-label="Clear search" onClick={() => onSearchChange("")}><X size={15} /></IconButton>,
            },
          }}
        />
      </Box>
      <Box ref={list} sx={{ flex: 1, minHeight: 0, overflow: "auto", px: 0.5, py: 0.5 }} onScroll={(event) => setTop(event.currentTarget.scrollTop)}>
        <Box sx={{ position: "relative", height: displayRows.length * rowHeight }}>
          {displayRows.slice(start, end).map((row, i) => {
            if (row.kind === "more") return <Box key="more" sx={{ position: "absolute", top: (start + i) * rowHeight, left: 12, right: 12, height: rowHeight }}>
              <Button size="small" disabled={loadingMore} onClick={onLoadMore}>
                {loadingMore ? "Loading…" : partialRoot ? `Show more in ${rootName}`
                  : partialSectionId ? `Show more in ${sections.get(partialSectionId)?.name ?? "section"}` : "Show more cases"}
              </Button>
            </Box>;
            const isRoot = row.kind === "root";
            const selected = sectionId ? row.kind === "section" && row.item.id === sectionId
              : Boolean(selectedId && row.kind === "case" && row.item.id === selectedId);
            const itemId = row.kind === "root" ? row.id : row.item.id;
            const itemName = row.kind === "root" ? rootName : row.kind === "section" ? row.item.name : row.item.title;
            const itemParent = row.kind === "root" ? null : row.item.id;
            const rowKey = row.kind === "root" ? row.id : row.item.id;
            const sectionExpanded = row.kind === "root" || row.kind === "section" ? row.expanded : false;
            const sectionCount = row.kind === "root" || row.kind === "section" ? row.count : 0;
            const descendants = row.kind === "case" ? [] : sectionDescendants(itemParent);
            const descendantsExpanded = [itemId, ...descendants].every((id) => !collapsed.has(id));
            const sectionPrefix = row.kind === "root" ? rootPrefix ?? "TC" : row.kind === "section" ? row.item.caseKeyPrefix : null;
            const actionsWidth = 96;
            return (
              <Stack key={rowKey} direction="row" alignItems="center"
                sx={{ position: "absolute", left: 0, right: 0, top: (start + i) * rowHeight, height: rowHeight - 1,
                  pl: `${Math.min(row.depth * 15, 108)}px`, borderRadius: 1, bgcolor: selected ? "action.selected" : undefined }}>
                {row.kind === "root" || row.kind === "section" ? (
                  <>
                    <ListItemButton onClick={() => toggle(itemId)} aria-current={selected || undefined}
                      draggable={!isRoot && canMove}
                      onDragStart={(event) => { if (!isRoot && row.kind === "section") beginSectionDrag(event, row.item.id); }}
                      onDragEnd={endDrag}
                      onDragOver={(event) => {
                        if (draggedSectionId) {
                          const sourceId = event.dataTransfer.getData("application/x-qamelot-section") || draggedSectionId;
                          if (sourceId === itemParent || (!isRoot && itemParent && sectionDescendants(sourceId).includes(itemParent))) return;
                          event.preventDefault();
                          event.dataTransfer.dropEffect = "move";
                          setDropTarget(isRoot ? "root:inside" : `section:${itemParent}:${sectionDropSide(event)}`);
                        } else allowDrop(event, isRoot ? "root" : `section:${itemParent}`);
                      }} onDragLeave={() => setDropTarget(null)}
                      onDrop={(event) => { void dropOnSection(event, !isRoot && row.kind === "section" ? row.item : undefined); }}
                      sx={{ minWidth: 0, height: "100%", px: 0.5, gap: 1, borderRadius: 1,
                        position: "relative", overflow: "visible",
                        opacity: isRoot ? 1 : draggedSectionId === itemParent ? 0.45 : 1,
                        color: "text.primary",
                        outline: dropTarget === `section:${itemParent}:inside` || dropTarget === "root:inside" ? 2 : undefined,
                        outlineColor: "primary.main",
                        "&::before": {
                          content: '""', position: "absolute", left: 8, right: 8, height: 2,
                          borderRadius: 2, bgcolor: "primary.main", zIndex: 2,
                          top: dropTarget === `section:${itemParent}:before` ? 0 : undefined,
                          bottom: dropTarget === `section:${itemParent}:after` ? 0 : undefined,
                          transform: dropTarget === `section:${itemParent}:before` ? "translateY(-1px)" : "translateY(1px)",
                          display: dropTarget === `section:${itemParent}:before` || dropTarget === `section:${itemParent}:after` ? "block" : "none",
                        },
                        cursor: !isRoot && canMove ? "grab" : undefined,
                        "& svg": { flexShrink: 0, color: "primary.main" },
                        "&.Mui-selected": { color: "text.primary" } }}>
                      {sectionExpanded ? <FolderOpen size={16} /> : <Folder size={16} />}
                      <Typography variant="body2" fontWeight={600} noWrap title={itemName}>{itemName}</Typography>
                      <Typography variant="caption" color="text.secondary"
                        sx={{ flexShrink: 0, display: "inline-flex", alignItems: "center", lineHeight: 1, height: "100%" }}>
                        {sectionExpanded && row.loaded < sectionCount ? `${row.loaded}/${sectionCount}` : sectionCount}
                      </Typography>
                      {!!descendants.length && <Tooltip title={descendantsExpanded ? "Collapse section and nested sections" : "Expand section and nested sections"}>
                        <IconButton className="section-toggle" size="small" disabled={!!filter}
                          aria-label={`${descendantsExpanded ? "Collapse" : "Expand"} ${itemName} and nested sections`}
                          onClick={(event) => { event.stopPropagation(); toggleDescendants(itemParent); }}
                          sx={{ opacity: 0, transition: "opacity 120ms", ".MuiListItemButton-root:hover &": { opacity: 1 },
                            ".MuiListItemButton-root:focus-within &": { opacity: 1 }, "@media (hover: none)": { opacity: 1 } }}>
                          {descendantsExpanded ? <ChevronsDownUp size={15} /> : <ChevronsUpDown size={15} />}
                        </IconButton>
                      </Tooltip>}
                      <Stack direction="row" alignItems="center" spacing={0} sx={{ ml: "auto", flexShrink: 0 }}>
                        {sectionPrefix && <Typography variant="caption" component="span" title="Section testcase prefix"
                            sx={{ px: 0.75, mr: 0.5, lineHeight: 1.6, borderRadius: 0.75, bgcolor: "action.selected",
                              cursor: "default" }}>{sectionPrefix}</Typography>}
                        <Stack direction="row" alignItems="center" spacing={0} sx={{
                          width: 0, opacity: 0, overflow: "hidden", pointerEvents: "none", flexShrink: 0,
                          transition: "width 120ms ease, opacity 120ms ease",
                          ".MuiListItemButton-root:hover &": { width: canCreate ? actionsWidth : 0, opacity: canCreate ? 1 : 0, pointerEvents: canCreate ? "auto" : "none" },
                          ".MuiListItemButton-root:focus-within &": { width: canCreate ? actionsWidth : 0, opacity: canCreate ? 1 : 0, pointerEvents: canCreate ? "auto" : "none" },
                          "@media (hover: none)": { width: canCreate ? actionsWidth : 0, opacity: canCreate ? 1 : 0, pointerEvents: canCreate ? "auto" : "none" },
                        }}>
                        {canCreate && <>
                          <Tooltip title="Edit section"><IconButton size="small" aria-label={`Edit section ${itemName}`}
                            onClick={(event) => { event.stopPropagation(); onEditSection(isRoot ? null : itemParent); }}>
                            <Pencil size={15} />
                          </IconButton></Tooltip>
                          <Tooltip title="Add testcase"><IconButton size="small" aria-label={`Add testcase to ${itemName}`}
                            onClick={(event) => { event.stopPropagation(); void startCreate("case", isRoot ? null : itemParent); }}>
                            <FilePlus2 size={16} />
                          </IconButton></Tooltip>
                          <Tooltip title="Add subsection"><IconButton size="small" aria-label={`Add subsection to ${itemName}`}
                            onClick={(event) => { event.stopPropagation(); void startCreate("section", isRoot ? null : itemParent); }}>
                            <FolderPlus size={16} />
                          </IconButton></Tooltip>
                        </>}
                        </Stack>
                      </Stack>
                    </ListItemButton>
                  </>
                ) : (
                  <ListItemButton onClick={() => onSelect(row.item.id)} aria-current={selected || undefined}
                    draggable={canMove} onDragStart={(event) => beginDrag(event, row.item.id)} onDragEnd={endDrag}
                    onDragOver={(event) => {
                      if (!canMove || !draggedId || draggedId === row.item.id) return;
                      event.preventDefault();
                      event.dataTransfer.dropEffect = "move";
                      setDropTarget(`case:${row.item.id}:${caseDropSide(event)}`);
                    }} onDragLeave={() => setDropTarget(null)}
                    onDrop={(event) => dropOnCase(event, row.item)}
                    title={`${row.item.automationStatus === "automated" ? "Automated" : "Manual"} · ${row.item.caseKey} · ${row.item.title}`}
                    sx={{ minWidth: 0, height: "100%", pl: 1.5, pr: 1, gap: 1, borderRadius: 1,
                      opacity: draggedId === row.item.id ? 0.45 : 1,
                      position: "relative", overflow: "visible",
                      "&::before": {
                        content: '""', position: "absolute", left: 8, right: 8, height: 2,
                        borderRadius: 2, bgcolor: "primary.main", zIndex: 2,
                        top: dropTarget === `case:${row.item.id}:before` ? 0 : undefined,
                        bottom: dropTarget === `case:${row.item.id}:after` ? 0 : undefined,
                        transform: dropTarget === `case:${row.item.id}:before` ? "translateY(-1px)" : "translateY(1px)",
                        display: dropTarget === `case:${row.item.id}:before` || dropTarget === `case:${row.item.id}:after` ? "block" : "none",
                      },
                      cursor: canMove ? "grab" : undefined,
                      "& svg": { flexShrink: 0, color: "text.secondary" },
                      "& .testcase-status-icon svg": { color: "inherit" },
                      "& .automated-status-icon": { color: "success.main" },
                      "& .case-clone-action svg": { color: "primary.main" } }}>
                    {row.item.automationStatus === "automated" ? <Bot className="automated-status-icon" size={15} aria-label="Automated" /> : <Hand size={15} aria-label="Manual" />}
                    <Typography noWrap variant="caption" color="primary"
                      sx={{ flexShrink: 0, maxWidth: "32%", display: "inline-flex", alignItems: "center", lineHeight: 1, height: "100%" }}>
                      {row.item.caseKey}
                    </Typography>
                    <Box sx={{ minWidth: 0, flex: 1, display: "flex", alignItems: "center", gap: 0.75 }}>
                      <Typography noWrap variant="body2" sx={{ minWidth: 0 }}>{row.item.title}</Typography>
                      {row.item.status !== "actual" && <TestcaseStatusIcon status={row.item.status} />}
                    </Box>
                    {canCreate && <Stack direction="row" alignItems="center" spacing={0} sx={{ ml: "auto", flexShrink: 0 }}>
                      <Tooltip title="Clone testcase"><IconButton className="case-clone-action" size="small" aria-label={`Clone testcase ${row.item.title}`}
                        sx={{ opacity: 0, transition: "opacity 120ms", ".MuiListItemButton-root:hover &": { opacity: 1 },
                          ".MuiListItemButton-root:focus-within &": { opacity: 1 }, "@media (hover: none)": { opacity: 1 } }}
                        onClick={(event) => { event.stopPropagation(); void cloneCase(row.item.id); }}>
                        <Copy size={15} />
                      </IconButton></Tooltip>
                    </Stack>}
                  </ListItemButton>
                )}
              </Stack>
            );
          })}
        </Box>
      </Box>
    </Stack>
  );
}
