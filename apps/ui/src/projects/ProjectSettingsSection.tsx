import { Accordion, AccordionDetails, AccordionSummary, Typography } from "@mui/material";
import { ChevronDown, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

export function ProjectSettingsSection({
  title,
  expanded,
  onChange,
  children,
  showTopBorder = false,
}: {
  title: string;
  expanded: boolean;
  onChange: (expanded: boolean) => void;
  children: ReactNode;
  showTopBorder?: boolean;
}) {
  return (
    <Accordion
      expanded={expanded}
      onChange={(_, open) => onChange(open)}
      disableGutters
      elevation={0}
      sx={{
        borderTop: showTopBorder ? 1 : 0,
        borderColor: "divider",
        "&::before": { display: "none" },
        "&.Mui-expanded": { m: 0 },
        bgcolor: "transparent",
      }}
    >
      <AccordionSummary
        sx={{
          px: 0,
          justifyContent: "flex-start",
          minHeight: 48,
          "&.Mui-expanded": { minHeight: 48 },
          "& .MuiAccordionSummary-content": { alignItems: "center", flexGrow: 0, gap: 0.75, my: 1 },
          "&:hover": { bgcolor: "action.hover" },
        }}
      >
        <Typography variant="h6">{title}</Typography>
        {expanded ? <ChevronDown size={18} aria-hidden /> : <ChevronRight size={18} aria-hidden />}
      </AccordionSummary>
      <AccordionDetails sx={{ px: 0, pt: 0 }}>{children}</AccordionDetails>
    </Accordion>
  );
}
