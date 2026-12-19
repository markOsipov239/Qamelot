import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Slider,
  Stack,
  Typography,
} from "@mui/material";
import { projectAvatarLimit } from "@qamelot/contracts";
import { useEffect, useRef, useState, type PointerEvent } from "react";

import {
  avatarMaxZoom,
  avatarMinZoom,
  avatarOutputSize,
  avatarViewport,
  centeredOffset,
  clampView,
  cropSourceRect,
  drawnSize,
  viewAfterZoom,
  type AvatarCropView,
} from "./avatarCrop";

function encodeAvatar(image: HTMLImageElement, view: AvatarCropView): string | null {
  const crop = cropSourceRect(view);
  const canvas = document.createElement("canvas");
  canvas.width = avatarOutputSize;
  canvas.height = avatarOutputSize;
  const context = canvas.getContext("2d");
  if (!context) {
    return null;
  }
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, avatarOutputSize, avatarOutputSize);
  context.drawImage(image, crop.sx, crop.sy, crop.size, crop.size, 0, 0, avatarOutputSize, avatarOutputSize);
  let quality = 0.9;
  let data = canvas.toDataURL("image/jpeg", quality);
  while (data.length > projectAvatarLimit && quality > 0.4) {
    quality -= 0.1;
    data = canvas.toDataURL("image/jpeg", quality);
  }
  return data.length > projectAvatarLimit ? null : data;
}

export function AvatarCropDialog({
  src,
  onCancel,
  onApply,
}: {
  src: string | null;
  onCancel: () => void;
  onApply: (avatar: string) => void;
}) {
  const imageRef = useRef<HTMLImageElement | null>(null);
  const drag = useRef<{ x: number; y: number; offsetX: number; offsetY: number } | null>(null);
  const [view, setView] = useState<AvatarCropView | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    const image = imageRef.current;
    if (src && image?.complete && image.naturalWidth > 0) {
      const start = {
        imageWidth: image.naturalWidth,
        imageHeight: image.naturalHeight,
        viewport: avatarViewport,
        zoom: 1,
      };
      setView(clampView({ ...start, ...centeredOffset(start) }));
      return;
    }
    setView(null);
  }, [src]);

  const drawn = view ? drawnSize(view) : null;

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (!view) {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, y: event.clientY, offsetX: view.offsetX, offsetY: view.offsetY };
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!view || !drag.current) {
      return;
    }
    setView(
      clampView({
        ...view,
        offsetX: drag.current.offsetX + event.clientX - drag.current.x,
        offsetY: drag.current.offsetY + event.clientY - drag.current.y,
      }),
    );
  }

  function onPointerUp() {
    drag.current = null;
  }

  return (
    <Dialog open={Boolean(src)} onClose={onCancel} maxWidth="xs" fullWidth>
      <DialogTitle>Avatar</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Typography color="text.secondary">Drag to choose a fragment. Scale to zoom.</Typography>
          <Box
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            sx={{
              position: "relative",
              width: avatarViewport,
              height: avatarViewport,
              mx: "auto",
              overflow: "hidden",
              borderRadius: 1,
              bgcolor: "background.default",
              cursor: view ? "grab" : "default",
              touchAction: "none",
              userSelect: "none",
            }}
          >
            {src ? (
              <img
                ref={imageRef}
                src={src}
                alt=""
                draggable={false}
                onLoad={(event) => {
                  const image = event.currentTarget;
                  const start = {
                    imageWidth: image.naturalWidth,
                    imageHeight: image.naturalHeight,
                    viewport: avatarViewport,
                    zoom: 1,
                  };
                  setView(clampView({ ...start, ...centeredOffset(start) }));
                }}
                style={{
                  position: "absolute",
                  left: view?.offsetX ?? 0,
                  top: view?.offsetY ?? 0,
                  width: drawn?.width ?? "auto",
                  height: drawn?.height ?? "auto",
                  maxWidth: "none",
                  pointerEvents: "none",
                }}
              />
            ) : null}
            <Box
              sx={{
                position: "absolute",
                inset: 0,
                borderRadius: "50%",
                boxShadow: "0 0 0 999px rgba(0, 0, 0, 0.45)",
                pointerEvents: "none",
              }}
            />
          </Box>
          <Stack spacing={0.5}>
            <Typography>Scale</Typography>
            <Slider
              min={avatarMinZoom}
              max={avatarMaxZoom}
              step={0.05}
              value={view?.zoom ?? 1}
              disabled={!view}
              onChange={(_event, value) => {
                if (!view || Array.isArray(value)) {
                  return;
                }
                setView(viewAfterZoom(view, value));
              }}
            />
          </Stack>
          {error ? <Alert severity="error">{error}</Alert> : null}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel}>Cancel</Button>
        <Button
          variant="contained"
          disabled={!view}
          onClick={() => {
            const image = imageRef.current;
            if (!image || !view) {
              return;
            }
            const avatar = encodeAvatar(image, view);
            if (!avatar) {
              setError("Avatar is too large");
              return;
            }
            onApply(avatar);
          }}
        >
          Apply
        </Button>
      </DialogActions>
    </Dialog>
  );
}
