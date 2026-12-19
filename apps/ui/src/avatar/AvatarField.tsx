import { Button, Stack, Typography } from "@mui/material";
import { Trash2 } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { AvatarCropDialog } from "../projects/AvatarCropDialog";
import { ProjectAvatar } from "../projects/ProjectAvatar";

export function AvatarField({
  name,
  avatar,
  pending,
  disabled = false,
  trailing,
  onChange,
}: {
  name: string;
  avatar: string;
  pending: boolean;
  disabled?: boolean;
  trailing?: ReactNode;
  onChange: (avatar: string) => void;
}) {
  const fileInput = useRef<HTMLInputElement | null>(null);
  const cropSrcRef = useRef<string | null>(null);
  const [cropSrc, setCropSrc] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (cropSrcRef.current) {
        URL.revokeObjectURL(cropSrcRef.current);
        cropSrcRef.current = null;
      }
    };
  }, []);

  function closeCrop() {
    if (cropSrcRef.current) {
      URL.revokeObjectURL(cropSrcRef.current);
      cropSrcRef.current = null;
    }
    setCropSrc(null);
    if (fileInput.current) {
      fileInput.current.value = "";
    }
  }

  return (
    <Stack direction="row" spacing={1} useFlexGap alignItems="center" sx={{ py: 0.5, width: "100%" }}>
      <ProjectAvatar name={name} avatar={avatar} />
      {disabled ? null : (
        <Button component="label" variant="outlined">
          Change
          <input
            ref={fileInput}
            hidden
            type="file"
            accept="image/*"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (!file) {
                return;
              }
              if (cropSrcRef.current) {
                URL.revokeObjectURL(cropSrcRef.current);
              }
              const next = URL.createObjectURL(file);
              cropSrcRef.current = next;
              setCropSrc(next);
            }}
          />
        </Button>
      )}
      {!disabled && avatar ? (
        <Button
          variant="contained"
          disabled={pending}
          aria-label="Remove avatar"
          onClick={() => onChange("")}
          sx={{
            minWidth: 40,
            px: 1,
            color: "#fff",
            bgcolor: "#bc4545",
            "&:hover": { bgcolor: "#a33a3a" },
          }}
        >
          <Trash2 size={18} fill="#fff" color="#fff" aria-hidden />
        </Button>
      ) : null}
      {trailing ? (
        <Typography sx={{ ml: "auto", whiteSpace: "nowrap", flexShrink: 0 }}>{trailing}</Typography>
      ) : null}
      <AvatarCropDialog
        src={cropSrc}
        onCancel={closeCrop}
        onApply={(next) => {
          onChange(next);
          closeCrop();
        }}
      />
    </Stack>
  );
}
