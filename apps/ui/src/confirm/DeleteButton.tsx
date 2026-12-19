import { Button } from "@mui/material";
import { useState } from "react";

import { ConfirmDeleteDialog } from "./ConfirmDeleteDialog";

export function DeleteButton({
  disabled,
  title,
  message,
  label = "Delete",
  onConfirm,
}: {
  disabled?: boolean;
  title: string;
  message: string;
  label?: string;
  onConfirm: () => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button color="error" disabled={disabled} onClick={() => setOpen(true)}>
        {label}
      </Button>
      <ConfirmDeleteDialog
        open={open}
        title={title}
        message={message}
        pending={disabled}
        onCancel={() => setOpen(false)}
        onConfirm={() => {
          setOpen(false);
          onConfirm();
        }}
      />
    </>
  );
}
