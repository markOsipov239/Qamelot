import { Box, Button, Stack, Typography } from "@mui/material";
import { categoryLabel, integrationCategories } from "@qamelot/contracts";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";

import { fetchIntegrations } from "../api";
import { DataError } from "../DataError";
import { headingGap } from "../theme/theme";
import type { AppUser } from "../user/user";
import { IntegrationIcon } from "./IntegrationIcon";

export function IntegrationsPage({
  user,
  onNavigate,
}: {
  user: AppUser;
  onNavigate: (href: string) => void;
}) {
  const integrations = useQuery({ queryKey: ["integrations"], queryFn: fetchIntegrations, retry: false });

  if (!user.access.globalAdmin) {
    return <Typography>This page is available to a global admin.</Typography>;
  }

  return (
    <Stack spacing={2} sx={{ maxWidth: 720 }}>
      <Typography variant="h5" component="h1" sx={{ mb: `${headingGap}px` }}>
        Integrations
      </Typography>
      {integrations.error ? <DataError message={integrations.error.message} /> : null}
      {integrationCategories.map((category) => {
        const items = integrations.data?.filter((item) => item.category === category) ?? [];
        return (
          <Stack key={category} spacing={1}>
            <Typography variant="h6">{categoryLabel(category)}</Typography>
            {items.length === 0 ? (
              <Typography color="text.secondary">No integrations yet.</Typography>
            ) : (
              items.map((item) => (
                <Box
                  key={item.id}
                  onClick={() => onNavigate(`/admin/integrations/${item.id}`)}
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 1,
                    px: 1,
                    py: 0.75,
                    borderRadius: 1,
                    cursor: "pointer",
                    "&:hover": { bgcolor: "action.hover" },
                  }}
                >
                  <IntegrationIcon system={item.system} />
                  <Box sx={{ minWidth: 0 }}>
                    <Typography>{item.name}</Typography>
                    <Typography color="text.secondary">{item.system}</Typography>
                  </Box>
                </Box>
              ))
            )}
          </Stack>
        );
      })}
      <Button
        size="small"
        variant="contained"
        startIcon={<Plus size={16} aria-hidden />}
        onClick={() => onNavigate("/admin/integrations/new")}
        sx={{ alignSelf: "flex-start", mt: 2 }}
      >
        Add integration
      </Button>
    </Stack>
  );
}
