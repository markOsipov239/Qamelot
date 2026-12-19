import { Box, Button, Divider, Menu, MenuItem, Typography } from "@mui/material";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Castle, LogOut, User } from "lucide-react";
import { useState } from "react";

import { logout } from "../api";
import type { AppUser } from "../user/user";
import { shellMetrics } from "./layout";

export function TopBar({
  user,
  onHome,
  onProfile,
}: {
  user: AppUser;
  onHome: () => void;
  onProfile: () => void;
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
      <Box sx={{ flex: 1 }} />
      <Button
        color="inherit"
        aria-haspopup="menu"
        aria-expanded={anchor ? "true" : undefined}
        onClick={(event) => setAnchor(event.currentTarget)}
        sx={{ textTransform: "none", fontSize: shellMetrics.topFont }}
      >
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
