import { Box, Divider, ListItemButton, ListItemIcon, ListItemText, Tooltip, Typography } from "@mui/material";
import { canAdminProject, canViewProject, type Access, type Project } from "@qamelot/contracts";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, ChevronRight, Crown, FolderKanban, PanelLeft, PanelLeftClose } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

import { fetchProjectIntegrations, fetchProjects } from "../api";
import { ProjectAvatar } from "../projects/ProjectAvatar";
import {
  expandableNavSectionAction,
  navItemSelected,
  navLabel,
  projectHasQamelotTms,
  projectIdFromPath,
  projectNavItems,
  projectSectionItems,
  readChoice,
  readSelectedProjectId,
  resolveNavProjectId,
  sectionStates,
  shellMetrics,
  sideNavSections,
  storageKeys,
  topNavItems,
  type NavMode,
  type SectionState,
} from "./layout";
import { navItemIcon } from "./navIcons";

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
  const projects = useQuery({ queryKey: ["projects"], queryFn: fetchProjects, retry: false });
  const pathProjectId = projectIdFromPath(path);
  const [rememberedProjectId, setRememberedProjectId] = useState(() =>
    readSelectedProjectId(localStorage, storageKeys.selectedProject),
  );
  useEffect(() => {
    if (pathProjectId == null) {
      return;
    }
    localStorage.setItem(storageKeys.selectedProject, String(pathProjectId));
    setRememberedProjectId(pathProjectId);
  }, [pathProjectId]);
  const visibleProjectIds = projects.data?.map((project) => project.id) ?? null;
  const currentProjectId = resolveNavProjectId(pathProjectId, rememberedProjectId, visibleProjectIds);
  const currentProject = (projects.data ?? []).find((project) => project.id === currentProjectId);
  const showProjectSection = currentProjectId != null && canViewProject(access, currentProjectId);
  const projectIntegrations = useQuery({
    queryKey: ["project-integrations", currentProjectId],
    queryFn: () => fetchProjectIntegrations(currentProjectId ?? 0),
    enabled: showProjectSection,
    retry: false,
  });
  const sectionItems = currentProjectId
    ? projectSectionItems(currentProjectId, projectHasQamelotTms(projectIntegrations.data ?? []), canAdminProject(access, currentProjectId))
    : [];
  const [adminState, setAdminState] = useState<SectionState>(() =>
    readChoice(localStorage, storageKeys.admin, sectionStates, "open"),
  );
  const [projectsState, setProjectsState] = useState<SectionState>(() =>
    readChoice(localStorage, storageKeys.projects, sectionStates, "open"),
  );
  const adminOpen = adminState === "open";
  const projectsOpen = projectsState === "open";
  const projectItems = projectNavItems(projects.data ?? []);
  const projectsById = new Map((projects.data ?? []).map((project) => [project.id, project]));

  function toggleSection(key: string, open: boolean, setState: (state: SectionState) => void) {
    const next: SectionState = open ? "closed" : "open";
    localStorage.setItem(key, next);
    setState(next);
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
        overflowY: "auto",
      }}
    >
      {sideNavSections(access).map((section) => (
        <ExpandableNavSection
          key={section.id}
          label={section.label}
          labels={labels}
          selected={path === "/admin"}
          open={adminOpen}
          icon={<Crown size={shellMetrics.navIcon} aria-hidden />}
          onOpen={() => onNavigate("/admin")}
          onToggle={() => toggleSection(storageKeys.admin, adminOpen, setAdminState)}
        >
          {section.items.map((item) => (
            <NavButton
              key={item.id}
              label={item.label}
              labels={labels}
              selected={navItemSelected(path, item.href)}
              nested={labels === "inline"}
              onClick={() => onNavigate(item.href)}
              icon={navItemIcon(item.id)}
            />
          ))}
        </ExpandableNavSection>
      ))}
      {topNavItems().map((item) => (
        <ExpandableNavSection
          key={item.id}
          label={item.label}
          labels={labels}
          selected={path === "/projects" || path === "/projects/new"}
          open={projectsOpen}
          icon={<FolderKanban size={shellMetrics.navIcon} aria-hidden />}
          onOpen={() => onNavigate(item.href)}
          onToggle={() => toggleSection(storageKeys.projects, projectsOpen, setProjectsState)}
        >
          {projectItems.map((projectItem) => {
            const project = projectsById.get(Number(projectItem.href.slice("/projects/".length)));
            return (
              <NavButton
                key={projectItem.id}
                label={projectItem.label}
                labels={labels}
                selected={navItemSelected(path, projectItem.href)}
                nested={labels === "inline"}
                onClick={() => onNavigate(projectItem.href)}
                icon={<ProjectNavAvatar project={project} name={projectItem.label} />}
              />
            );
          })}
        </ExpandableNavSection>
      ))}
      {showProjectSection && currentProjectId ? (
        <Box sx={{ pb: 1 }}>
          {projectsOpen ? null : <Divider sx={{ mx: 1.5, my: 0.75 }} />}
          <CurrentProjectHeading
            name={currentProject?.name ?? `Project ${currentProjectId}`}
            project={currentProject}
            labels={labels}
            selected={path === `/projects/${currentProjectId}` || path === `/projects/${currentProjectId}/edit`}
            onClick={() => onNavigate(`/projects/${currentProjectId}`)}
          />
          {sectionItems.map((item) => (
            <NavButton
              key={item.id}
              label={item.label}
              labels={labels}
              selected={navItemSelected(path, item.href)}
              onClick={() => onNavigate(item.href)}
              icon={navItemIcon(item.id)}
            />
          ))}
        </Box>
      ) : null}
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

function ExpandableNavSection({
  label,
  labels,
  selected,
  open,
  icon,
  onOpen,
  onToggle,
  children,
}: {
  label: string;
  labels: "inline" | "tooltip";
  selected: boolean;
  open: boolean;
  icon: ReactNode;
  onOpen: () => void;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <Box sx={{ pb: open ? 0.5 : 0 }}>
      <NavButton
        label={label}
        labels={labels}
        selected={selected}
        expanded={open}
        onClick={expandableNavSectionAction(labels) === "toggle" ? onToggle : onOpen}
        icon={icon}
        trailing={
          labels === "inline" ? (
            <Box
              component="span"
              onClick={(event) => {
                event.stopPropagation();
                onToggle();
              }}
              sx={{ display: "inline-flex", ml: "auto" }}
            >
              {open ? (
                <ChevronDown size={shellMetrics.navIcon} aria-hidden />
              ) : (
                <ChevronRight size={shellMetrics.navIcon} aria-hidden />
              )}
            </Box>
          ) : null
        }
      />
      {open ? (
        <>
          {children}
          <Divider sx={{ mx: 1.5, my: 0.75 }} />
        </>
      ) : null}
    </Box>
  );
}

function ProjectNavAvatar({
  project,
  name,
  size = shellMetrics.navIcon,
}: {
  project: Project | undefined;
  name: string;
  size?: number;
}) {
  return <ProjectAvatar name={project?.name ?? name} avatar={project?.avatar ?? ""} size={size} />;
}

function CurrentProjectHeading({
  name,
  project,
  labels,
  selected,
  onClick,
}: {
  name: string;
  project: Project | undefined;
  labels: "inline" | "tooltip";
  selected: boolean;
  onClick: () => void;
}) {
  const button = (
    <ListItemButton
      selected={selected}
      onClick={onClick}
      aria-label={labels === "tooltip" ? name : undefined}
      sx={{
        mx: 0,
        my: 0.5,
        px: 1,
        py: labels === "inline" ? 0.75 : 0.5,
        flex: "0 0 auto",
        minHeight: labels === "inline" ? 44 : 40,
        borderRadius: 1,
        alignItems: "center",
        justifyContent: labels === "tooltip" ? "center" : "flex-start",
        overflow: "hidden",
      }}
    >
      <ListItemIcon sx={{ minWidth: labels === "tooltip" ? 0 : 36, color: "inherit" }}>
        <ProjectNavAvatar project={project} name={name} size={shellMetrics.navProjectAvatar} />
      </ListItemIcon>
      {labels === "inline" ? (
        <Typography
          noWrap
          title={name}
          sx={{ minWidth: 0, flex: 1, overflow: "hidden", textOverflow: "ellipsis", fontSize: shellMetrics.navFont, fontWeight: 700, lineHeight: 1.2 }}
        >
          {name}
        </Typography>
      ) : null}
    </ListItemButton>
  );

  if (labels === "tooltip") {
    return (
      <Tooltip title={name} placement="right">
        {button}
      </Tooltip>
    );
  }
  return button;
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
        overflow: "hidden",
      }}
    >
      <ListItemIcon sx={{ minWidth: labels === "tooltip" ? 0 : 32, color: "inherit" }}>{icon}</ListItemIcon>
      {labels === "inline" ? (
        <ListItemText
          primary={label}
          sx={{ my: 0, minWidth: 0, overflow: "hidden" }}
          slotProps={{
            primary: {
              noWrap: true,
              title: label,
              sx: { lineHeight: 1.2, fontSize: shellMetrics.navFont, overflow: "hidden", textOverflow: "ellipsis" },
            },
          }}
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
