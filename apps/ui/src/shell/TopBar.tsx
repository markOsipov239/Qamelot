import { Box, Button, Divider, Menu, MenuItem, Typography } from "@mui/material";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Castle, LogOut, User } from "lucide-react";
import { useState } from "react";

import { logout } from "../api";
import { ProjectAvatar } from "../projects/ProjectAvatar";
import type { AppUser } from "../user/user";
import { Breadcrumbs } from "./Breadcrumbs.tsx";
import { shellMetrics } from "./layout";

export function TopBar({
  user,
  path,
  onHome,
  onProfile,
  onNavigate,
}: {
  user: AppUser;
  path: string;
  onHome: () => void;
  onProfile: () => void;
  onNavigate: (href: string) => void;
}) {
  const queryClient = useQueryClient();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const signOut = useMutation({
    mutationFn: logout,
    onSuccess: async () => {
      setAnchor(null);
      await queryClient.invalidateQueries({ queryKey: ["me"] });
    },
  });

  return (
    <Box
      component="header"
      sx={{
        height: shellMetrics.topBar,
        px: 1.5,
        display: "flex",
        alignItems: "center",
        gap: 1,
        borderBottom: 1,
        borderColor: "divider",
        bgcolor: "background.paper",
      }}
    >
      <Button
        onClick={onHome}
        color="inherit"
        sx={{ gap: 1, px: 1, minWidth: 0, textTransform: "none", fontSize: shellMetrics.topFont }}
      >
        <Castle size={shellMetrics.topIcon} aria-hidden />
        <Typography component="span" sx={{ fontWeight: 700, fontSize: shellMetrics.topFont }}>
          Qamelot
        </Typography>
      </Button>
      <Breadcrumbs path={path} onNavigate={onNavigate} />
      <Box sx={{ flex: 1 }} />
      <Button
        color="inherit"
        aria-haspopup="menu"
        aria-expanded={anchor ? "true" : undefined}
        onClick={(event) => setAnchor(event.currentTarget)}
        sx={{ textTransform: "none", fontSize: shellMetrics.topFont, gap: 1 }}
      >
        <ProjectAvatar name={user.displayName} avatar={user.avatar} size={28} />
        {user.displayName}
      </Button>
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}>
        <MenuItem
          onClick={() => {
            setAnchor(null);
            onProfile();
          }}
        >
          <User size={16} aria-hidden style={{ marginRight: 8 }} />
          Profile
        </MenuItem>
        <Divider />
        <MenuItem onClick={() => signOut.mutate()} disabled={signOut.isPending}>
          <LogOut size={16} aria-hidden style={{ marginRight: 8 }} />
          Sign out
        </MenuItem>
      </Menu>
    </Box>
  );
}
