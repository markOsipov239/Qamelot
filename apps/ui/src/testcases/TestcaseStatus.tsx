import { Box, Chip, Menu, MenuItem, Tooltip } from "@mui/material";
import type { TestcaseAutomationStatus, TestcaseStatus } from "@qamelot/contracts";
import { Archive, Bot, ChevronDown, CircleAlert, CircleCheck, Eye, FileText, Hand } from "lucide-react";
import { useState } from "react";

const statusDetails: Record<TestcaseStatus, {
  label: string;
  color: "default" | "primary" | "warning" | "success" | "error";
  Icon: typeof FileText;
}> = {
  draft: { label: "Draft", color: "default", Icon: FileText },
  review: { label: "Review", color: "primary", Icon: Eye },
  needs_changes: { label: "Needs changes", color: "warning", Icon: CircleAlert },
  actual: { label: "Actual", color: "success", Icon: CircleCheck },
  archive: { label: "Archive", color: "error", Icon: Archive },
};

function statusColorToken(color: (typeof statusDetails)[TestcaseStatus]["color"]) {
  return color === "default" ? "text.secondary" : `${color}.main`;
}

const chipIconSx = {
  display: "block",
  alignSelf: "center",
  verticalAlign: "middle",
  marginLeft: "5px",
  marginRight: 0,
};

function StatusOptionBadge({ status }: { status: TestcaseStatus }) {
  const { label, color, Icon } = statusDetails[status];
  const colorToken = statusColorToken(color);
  return <Chip size="small" variant="outlined" color={color} icon={<Icon size={14} />} label={label}
    sx={{ color: colorToken, borderColor: colorToken,
      "& .MuiChip-icon": { ...chipIconSx, color: "inherit" } }} />;
}

export function TestcaseStatusIcon({ status }: { status: TestcaseStatus }) {
  const { label, color, Icon } = statusDetails[status];
  const colorToken = statusColorToken(color);
  return <Tooltip title={label}>
    <Box component="span" className="testcase-status-icon" aria-label={label}
      sx={{ display: "inline-flex", alignItems: "center", color: colorToken, "& svg": { color: "inherit" } }}>
      <Icon size={15} />
    </Box>
  </Tooltip>;
}

export function TestcaseStatusChip({ status, editable = false, disabled = false, onChange }: {
  status: TestcaseStatus;
  editable?: boolean;
  disabled?: boolean;
  onChange?: (status: TestcaseStatus) => void;
}) {
  const { label, color, Icon } = statusDetails[status];
  const colorToken = statusColorToken(color);
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  return <>
    <Chip size="small" variant="outlined" color={color} icon={<Icon size={14} />} label={label}
      aria-label={editable ? `${label}, change status` : label} aria-haspopup={editable ? "menu" : undefined}
      deleteIcon={editable ? <ChevronDown size={14} aria-label="Open status options" /> : undefined}
      onDelete={editable ? (event) => { if (!disabled) setAnchorEl(event.currentTarget); } : undefined}
      sx={{ color: colorToken, borderColor: colorToken,
        "& .MuiChip-icon": { ...chipIconSx, color: "inherit" },
        ...(editable ? { "& .MuiChip-deleteIcon": { color: "inherit", mr: 0.5 } } : {}) }} />
    <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={() => setAnchorEl(null)}>
      {(Object.keys(statusDetails) as TestcaseStatus[]).map((option) => <MenuItem key={option} selected={option === status} disabled={disabled}
        onClick={() => { setAnchorEl(null); if (option !== status) onChange?.(option); }}>
        <StatusOptionBadge status={option} />
      </MenuItem>)}
    </Menu>
  </>;
}

export function TestcaseAutomationStatusChip({ status, editable = false, disabled = false, onChange }: {
  status: TestcaseAutomationStatus;
  editable?: boolean;
  disabled?: boolean;
  onChange?: (status: TestcaseAutomationStatus) => void;
}) {
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const automated = status === "automated";
  const options: TestcaseAutomationStatus[] = ["manual", "automated"];
  return <>
    <Chip size="small" variant="outlined" color={automated ? "success" : "default"}
      icon={automated ? <Bot size={14} /> : <Hand size={14} />} label={automated ? "Automated" : "Manual"}
      aria-label={editable ? `${automated ? "Automated" : "Manual"}, change automation status` : automated ? "Automated" : "Manual"}
      aria-haspopup={editable ? "menu" : undefined}
      deleteIcon={editable ? <ChevronDown size={14} aria-label="Open automation status options" /> : undefined}
      onDelete={editable ? (event) => { if (!disabled) setAnchorEl(event.currentTarget); } : undefined}
      sx={{ "& .MuiChip-icon": chipIconSx,
        ...(editable ? { "& .MuiChip-deleteIcon": { mr: 0.5 } } : {}) }} />
    <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={() => setAnchorEl(null)}>
      {options.map((option) => <MenuItem key={option} selected={option === status} disabled={disabled}
        onClick={() => { setAnchorEl(null); if (option !== status) onChange?.(option); }}>
        <Chip size="small" variant="outlined" color={option === "automated" ? "success" : "default"}
          icon={option === "automated" ? <Bot size={14} /> : <Hand size={14} />}
          label={option === "automated" ? "Automated" : "Manual"}
          sx={{ "& .MuiChip-icon": chipIconSx }} />
      </MenuItem>)}
    </Menu>
  </>;
}
