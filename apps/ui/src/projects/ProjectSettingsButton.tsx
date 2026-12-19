import { IconButton } from "@mui/material";
import { Settings } from "lucide-react";

export function ProjectSettingsButton({
  projectName,
  onOpen,
}: {
  projectName: string;
  onOpen: () => void;
}) {
  return (
    <IconButton
      aria-label={`Settings for ${projectName}`}
      onClick={(event) => {
        event.stopPropagation();
        onOpen();
      }}
    >
      <Settings size={18} aria-hidden />
    </IconButton>
  );
}
