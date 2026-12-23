import { Box, Collapse, List, ListItemButton, ListItemText, Stack, Typography } from "@mui/material";
import {
  buildTestResultTree,
  testResultTreeNodeKind,
  type BlockedTest,
  type TestResult,
  type TestResultListMode,
  type TestResultTreeNode,
  type TestResultTreeNodeKind,
} from "@qamelot/contracts";
import { Box as ClassIcon, File, FlaskConical, Folder } from "lucide-react";
import { useState } from "react";

import { ResultLockIcon } from "./ResultLockIcon";
import { resultStatusColor, resultStatusLabel } from "./resultUi";
import { resultIsQuarantined, testcaseHref } from "./resultView";
import { TestcaseIdChip } from "./TestcaseIdChip";

export function ResultList({
  results,
  blockedTests,
  mode,
  selectedId,
  projectId,
  onSelect,
  onNavigate,
}: {
  results: TestResult[];
  blockedTests: readonly BlockedTest[];
  mode: TestResultListMode;
  selectedId: string | null;
  projectId: number;
  onSelect: (result: TestResult) => void;
  onNavigate: (href: string) => void;
}) {
  if (results.length === 0) {
    return (
      <Typography color="text.secondary" sx={{ p: 1.5 }}>
        No tests match the current filters
      </Typography>
    );
  }
  if (mode === "tree") {
    return (
      <List dense disablePadding>
        {buildTestResultTree(results).map((node) => (
          <TreeNode
            key={node.id}
            node={node}
            blockedTests={blockedTests}
            selectedId={selectedId}
            projectId={projectId}
            onSelect={onSelect}
            onNavigate={onNavigate}
            depth={0}
          />
        ))}
      </List>
    );
  }
  return (
    <List dense disablePadding>
      {results.map((result) => (
        <ResultRow
          key={result.id}
          result={result}
          quarantined={resultIsQuarantined(blockedTests, result)}
          selected={result.id === selectedId}
          projectId={projectId}
          onSelect={onSelect}
          onNavigate={onNavigate}
        />
      ))}
    </List>
  );
}

function ResultRow({
  result,
  quarantined,
  selected,
  projectId,
  onSelect,
  onNavigate,
  label,
}: {
  result: TestResult;
  quarantined: boolean;
  selected: boolean;
  projectId: number;
  onSelect: (result: TestResult) => void;
  onNavigate: (href: string) => void;
  label?: string;
}) {
  return (
    <ListItemButton selected={selected} onClick={() => onSelect(result)} sx={{ py: 0.4, alignItems: "flex-start" }}>
      <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: resultStatusColor[result.status], mr: 1, mt: 0.7, flexShrink: 0 }} />
      <ListItemText
        primary={
          <Stack direction="row" spacing={0.75} alignItems="center" sx={{ minWidth: 0 }}>
            <TestcaseIdChip
              testcaseId={result.testcaseId}
              href={testcaseHref(projectId, result.caseId)}
              onNavigate={onNavigate}
            />
            <Typography noWrap sx={{ fontSize: 13 }}>
              {label ?? result.shortName}
            </Typography>
            {quarantined ? <ResultLockIcon size={12} /> : null}
          </Stack>
        }
        primaryTypographyProps={{ component: "div" }}
        secondary={result.fullName}
        secondaryTypographyProps={{ noWrap: true, fontSize: 11 }}
      />
      <Typography variant="caption" sx={{ color: resultStatusColor[result.status], ml: 1, mt: 0.4, flexShrink: 0 }}>
        {resultStatusLabel(result.status)}
        {result.attempts > 1 ? ` · ${result.attempts}` : ""}
      </Typography>
    </ListItemButton>
  );
}

function TreeKindIcon({ kind }: { kind: TestResultTreeNodeKind }) {
  const Icon = kind === "file" ? File : kind === "class" ? ClassIcon : kind === "test" ? FlaskConical : Folder;
  return (
    <Box sx={{ width: 14, height: 14, display: "grid", placeItems: "center", color: "text.secondary", flexShrink: 0 }}>
      <Icon size={14} aria-hidden />
    </Box>
  );
}

function TreeNode({
  node,
  blockedTests,
  selectedId,
  projectId,
  onSelect,
  onNavigate,
  depth,
}: {
  node: TestResultTreeNode;
  blockedTests: readonly BlockedTest[];
  selectedId: string | null;
  projectId: number;
  onSelect: (result: TestResult) => void;
  onNavigate: (href: string) => void;
  depth: number;
}) {
  const [open, setOpen] = useState(true);
  if (node.result && node.children.length === 0) {
    return (
      <Box sx={{ pl: depth * 1.25 }}>
        <ResultRow
          result={node.result}
          quarantined={resultIsQuarantined(blockedTests, node.result)}
          selected={node.result.id === selectedId}
          projectId={projectId}
          onSelect={onSelect}
          onNavigate={onNavigate}
          label={node.name}
        />
      </Box>
    );
  }
  return (
    <Box>
      <ListItemButton
        onClick={() => setOpen((value) => !value)}
        sx={{ py: 0.5, pl: 1 + depth * 1.25, alignItems: "center", minHeight: 28 }}
      >
        <Stack direction="row" alignItems="center" spacing={0.75} sx={{ minWidth: 0, height: 18 }}>
          <TreeKindIcon kind={testResultTreeNodeKind(node)} />
          <Typography
            sx={{
              fontSize: 12,
              lineHeight: 1,
              color: "text.secondary",
              display: "flex",
              alignItems: "center",
              height: 18,
            }}
          >
            {node.name}
          </Typography>
        </Stack>
      </ListItemButton>
      <Collapse in={open}>
        <Stack>
          {node.result ? (
            <Box sx={{ pl: (depth + 1) * 1.25 }}>
              <ResultRow
                result={node.result}
                quarantined={resultIsQuarantined(blockedTests, node.result)}
                selected={node.result.id === selectedId}
                projectId={projectId}
                onSelect={onSelect}
                onNavigate={onNavigate}
                label={node.name}
              />
            </Box>
          ) : null}
          {node.children.map((child) => (
            <TreeNode
              key={child.id}
              node={child}
              blockedTests={blockedTests}
              selectedId={selectedId}
              projectId={projectId}
              onSelect={onSelect}
              onNavigate={onNavigate}
              depth={depth + 1}
            />
          ))}
        </Stack>
      </Collapse>
    </Box>
  );
}
