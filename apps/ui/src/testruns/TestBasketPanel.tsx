import { Box, Button, Collapse, IconButton, Paper, Stack, Tooltip, Typography } from "@mui/material";
import { ChevronDown, ChevronUp, ListPlus, Play, Trash2, X } from "lucide-react";
import { useState } from "react";

import { RunLaunchDialog } from "./RunLaunchDialog";
import { useTestBasket } from "./TestBasket";

export function TestBasketPanel({ projectId, onNavigate }: { projectId: number; onNavigate: (href: string) => void }) {
  const basket = useTestBasket();
  const tests = basket.tests(projectId);
  const [expanded, setExpanded] = useState(false);
  const [launching, setLaunching] = useState(false);
  if (!tests.length) return null;
  return <>
    <Paper elevation={8} sx={{ position: "fixed", bottom: 16, left: "50%", transform: "translateX(-50%)", zIndex: 1100,
      maxWidth: "min(680px, 94vw)", border: 1, borderColor: "divider", p: 1 }}>
      <Stack direction="row" alignItems="center" spacing={1}>
        <ListPlus size={18} />
        <Button onClick={() => setExpanded(!expanded)} endIcon={expanded ? <ChevronDown size={16} /> : <ChevronUp size={16} />}>
          Selected tests · {tests.length}
        </Button>
        <Button variant="contained" size="small" startIcon={<Play size={16} />} onClick={() => setLaunching(true)}>Run</Button>
        <Tooltip title="Clear selected tests"><IconButton size="small" aria-label="Clear selected tests" onClick={() => basket.clear(projectId)}><Trash2 size={16} /></IconButton></Tooltip>
      </Stack>
      <Collapse in={expanded}><Box sx={{ maxHeight: 220, overflow: "auto", pt: 1 }}>
        {tests.map((name) => <Stack key={name} direction="row" alignItems="center" spacing={1}>
          <Typography variant="body2" sx={{ overflowWrap: "anywhere", flex: 1 }}>{name}</Typography>
          <IconButton size="small" aria-label={`Remove ${name}`} onClick={() => basket.toggle(projectId, name)}><X size={14} /></IconButton>
        </Stack>)}
      </Box></Collapse>
    </Paper>
    <RunLaunchDialog projectId={projectId} open={launching} selectedTests={tests} onClose={() => setLaunching(false)}
      onStarted={(id) => { setLaunching(false); basket.clear(projectId); onNavigate(`/projects/${projectId}/runs/${id}`); }} />
  </>;
}
