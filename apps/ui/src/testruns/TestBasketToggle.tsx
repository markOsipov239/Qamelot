import { IconButton, Tooltip } from "@mui/material";
import { Minus, Plus } from "lucide-react";

import { useTestBasket } from "./TestBasket";

export function TestBasketToggle({ projectId, fullName }: { projectId: number; fullName: string }) {
  const basket = useTestBasket();
  const selected = basket.tests(projectId).includes(fullName);
  const label = selected ? "Remove from next testrun" : "Add to next testrun";
  return <Tooltip title={label}><IconButton size="small" aria-label={label} aria-pressed={selected}
    color={selected ? "primary" : "default"} onClick={(event) => { event.stopPropagation(); basket.toggle(projectId, fullName); }}>
    {selected ? <Minus size={16} /> : <Plus size={16} />}
  </IconButton></Tooltip>;
}
