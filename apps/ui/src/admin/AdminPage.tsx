import { ListItemButton, ListItemIcon, ListItemText, Stack, Typography } from "@mui/material";

import { headingGap } from "../theme/theme";
import type { AppUser } from "../user/user";
import { sideNavSections } from "../shell/layout";
import { navItemIcon } from "../shell/navIcons";

export function AdminPage({
  user,
  onNavigate,
}: {
  user: AppUser;
  onNavigate: (href: string) => void;
}) {
  const items = sideNavSections(user.access)[0]?.items ?? [];

  return (
    <Stack spacing={2} sx={{ maxWidth: 640 }}>
      <Typography variant="h5" component="h1" sx={{ mb: `${headingGap}px` }}>
        Admin
      </Typography>
      {items.map((item) => (
        <ListItemButton
          key={item.id}
          onClick={() => onNavigate(item.href)}
          sx={{ borderRadius: 1, px: 1, py: 0.75 }}
        >
          <ListItemIcon sx={{ minWidth: 32, color: "inherit" }}>{navItemIcon(item.id)}</ListItemIcon>
          <ListItemText primary={item.label} sx={{ my: 0 }} />
        </ListItemButton>
      ))}
    </Stack>
  );
}
