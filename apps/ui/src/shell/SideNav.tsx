import { Box, ListItemButton, ListItemIcon, ListItemText, Tooltip } from "@mui/material";
import {
  Bot,
  ChevronDown,
  ChevronRight,
  Crown,
  Database,
  FolderKanban,
  PanelLeft,
  PanelLeftClose,
  ScrollText,
  Users,
} from "lucide-react";
import { useState, type ReactNode } from "react";

import type { Access } from "@qamelot/contracts";

import {
  navItemSelected,
  navLabel,
  readChoice,
  sectionStates,
  shellMetrics,
  sideNavSections,
  storageKeys,
  topNavItems,
  type NavMode,
  type SectionState,
} from "./layout";

export function SideNav({
  mode,
  path,
  access,
  onNavigate,
  onToggle,
}: {
  mode: NavMode;
  path: string;
  access: Access;
  onNavigate: (href: string) => void;
  onToggle: () => void;
}) {
  const labels = navLabel(mode);
  const width = mode === "full" ? shellMetrics.navFull : shellMetrics.navCompact;
  const toggleLabel = mode === "full" ? "Collapse" : "Expand";
  const [adminState, setAdminState] = useState<SectionState>(() =>
    readChoice(localStorage, storageKeys.admin, sectionStates, "open"),
  );
  const adminOpen = adminState === "open";

  function toggleAdmin() {
    const next: SectionState = adminOpen ? "closed" : "open";
    localStorage.setItem(storageKeys.admin, next);
    setAdminState(next);
  }

  return (
    <Box
      component="nav"
      aria-label="Main"
      sx={{
        width,
        flexShrink: 0,
        display: "flex",
        flexDirection: "column",
        borderRight: 1,
        borderColor: "divider",
        bgcolor: "background.paper",
        py: 0.5,
      }}
    >
      {sideNavSections(access).map((section) => (
        <Box key={section.id} sx={{ pb: adminOpen ? 1 : 0 }}>
          <NavButton
            label={section.label}
            labels={labels}
            selected={false}
            expanded={adminOpen}
            onClick={toggleAdmin}
            icon={<Crown size={shellMetrics.navIcon} aria-hidden />}
            trailing={
              labels === "inline" ? (
                adminOpen ? (
                  <ChevronDown size={shellMetrics.navIcon} aria-hidden />
                ) : (
                  <ChevronRight size={shellMetrics.navIcon} aria-hidden />
                )
              ) : null
            }
          />
          {adminOpen
            ? section.items.map((item) => (
                <NavButton
                  key={item.id}
                  label={item.label}
                  labels={labels}
                  selected={navItemSelected(path, item.href)}
                  nested={labels === "inline"}
                  onClick={() => onNavigate(item.href)}
                  icon={itemIcon(item.id)}
                />
              ))
            : null}
        </Box>
      ))}
      {topNavItems().map((item) => (
        <NavButton
          key={item.id}
          label={item.label}
          labels={labels}
          selected={navItemSelected(path, item.href)}
          onClick={() => onNavigate(item.href)}
          icon={itemIcon(item.id)}
        />
      ))}
      <Box sx={{ flex: 1 }} />
      <NavButton
        label={toggleLabel}
        labels={labels}
        selected={false}
        onClick={onToggle}
        icon={
          mode === "full" ? (
            <PanelLeftClose size={shellMetrics.navIcon} aria-hidden />
          ) : (
            <PanelLeft size={shellMetrics.navIcon} aria-hidden />
          )
        }
      />
    </Box>
  );
}

function itemIcon(id: string) {
  const size = shellMetrics.navIcon;
  if (id === "projects") {
    return <FolderKanban size={size} aria-hidden />;
  }
  if (id === "users") {
    return <Users size={size} aria-hidden />;
  }
  if (id === "database") {
    return <Database size={size} aria-hidden />;
  }
  if (id === "logs") {
    return <ScrollText size={size} aria-hidden />;
  }
  return <Bot size={size} aria-hidden />;
}

function NavButton({
  label,
  labels,
  selected,
  expanded,
  nested = false,
  onClick,
  icon,
  trailing,
}: {
  label: string;
  labels: "inline" | "tooltip";
  selected: boolean;
  expanded?: boolean;
  nested?: boolean;
  onClick: () => void;
  icon: ReactNode;
  trailing?: ReactNode;
}) {
  const button = (
    <ListItemButton
      selected={selected}
      onClick={onClick}
      aria-label={labels === "tooltip" ? label : undefined}
      aria-expanded={expanded}
      sx={{
        mx: 0.5,
        my: 0.25,
        ml: nested ? 2 : 0.5,
        flex: "0 0 auto",
        minHeight: shellMetrics.navItem,
        height: shellMetrics.navItem,
        py: 0,
        px: 1,
        borderRadius: 1,
        justifyContent: labels === "tooltip" ? "center" : "flex-start",
      }}
    >
      <ListItemIcon sx={{ minWidth: labels === "tooltip" ? 0 : 32, color: "inherit" }}>{icon}</ListItemIcon>
      {labels === "inline" ? (
        <ListItemText
          primary={label}
          sx={{ my: 0 }}
          slotProps={{ primary: { sx: { lineHeight: 1.2, fontSize: shellMetrics.navFont } } }}
        />
      ) : null}
      {trailing}
    </ListItemButton>
  );

  if (labels === "tooltip") {
    return (
      <Tooltip title={label} placement="right">
        {button}
      </Tooltip>
    );
  }
  return button;
}
