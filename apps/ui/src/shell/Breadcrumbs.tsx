import { Box, Button, Typography } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";

import { fetchGroup, fetchIntegration, fetchProjects, fetchUser } from "../api";
import { breadcrumbsFor } from "./breadcrumbs";
import {
  groupIdFromPath,
  integrationIdFromPath,
  profileUserIdFromPath,
  projectIdFromPath,
  shellMetrics,
  userIdFromPath,
} from "./layout";

export function Breadcrumbs({
  path,
  onNavigate,
}: {
  path: string;
  onNavigate: (href: string) => void;
}) {
  const projectId = projectIdFromPath(path);
  const userId = userIdFromPath(path) ?? profileUserIdFromPath(path);
  const groupId = groupIdFromPath(path);
  const integrationId = integrationIdFromPath(path);
  const projects = useQuery({
    queryKey: ["projects"],
    queryFn: fetchProjects,
    enabled: projectId != null,
    retry: false,
  });
  const user = useQuery({
    queryKey: ["user", userId],
    queryFn: () => fetchUser(userId as string),
    enabled: userId != null,
    retry: false,
  });
  const group = useQuery({
    queryKey: ["group", groupId],
    queryFn: () => fetchGroup(groupId as string),
    enabled: groupId != null,
    retry: false,
  });
  const integration = useQuery({
    queryKey: ["integration", integrationId],
    queryFn: () => fetchIntegration(integrationId as string),
    enabled: integrationId != null,
    retry: false,
  });
  const crumbs = breadcrumbsFor(path, {
    project: projects.data?.find((item) => item.id === projectId)?.name,
    user: user.data?.displayName,
    group: group.data?.name,
    integration: integration.data?.name,
  });

  if (crumbs.length === 0) {
    return null;
  }

  return (
    <Box
      component="nav"
      aria-label="Breadcrumb"
      sx={{ display: "flex", alignItems: "center", minWidth: 0, gap: 0.25 }}
    >
      {crumbs.map((crumb, index) => (
        <Box key={crumb.href} sx={{ display: "flex", alignItems: "center", minWidth: 0, gap: 0.25 }}>
          <ChevronRight size={16} aria-hidden />
          <Button
            color="inherit"
            onClick={() => onNavigate(crumb.href)}
            aria-current={index === crumbs.length - 1 ? "page" : undefined}
            sx={{
              textTransform: "none",
              fontSize: shellMetrics.topFont,
              minWidth: 0,
              px: 0.5,
              maxWidth: 220,
              fontWeight: index === crumbs.length - 1 ? 600 : 400,
            }}
          >
            <Typography noWrap sx={{ fontSize: shellMetrics.topFont }} title={crumb.label}>
              {crumb.label}
            </Typography>
          </Button>
        </Box>
      ))}
    </Box>
  );
}
