export const avatarViewport = 280;
export const avatarOutputSize = 256;
export const avatarMinZoom = 1;
export const avatarMaxZoom = 4;

export type AvatarCropView = {
  imageWidth: number;
  imageHeight: number;
  viewport: number;
  zoom: number;
  offsetX: number;
  offsetY: number;
};

export function coverScale(imageWidth: number, imageHeight: number, viewport: number): number {
  return Math.max(viewport / imageWidth, viewport / imageHeight);
}

export function clampZoom(zoom: number): number {
  return Math.min(avatarMaxZoom, Math.max(avatarMinZoom, zoom));
}

export function clampOffset(offset: number, drawnSize: number, viewport: number): number {
  const min = Math.min(0, viewport - drawnSize);
  return Math.min(0, Math.max(min, offset));
}

export function drawnSize(view: Pick<AvatarCropView, "imageWidth" | "imageHeight" | "viewport" | "zoom">): {
  width: number;
  height: number;
  scale: number;
} {
  const scale = coverScale(view.imageWidth, view.imageHeight, view.viewport) * clampZoom(view.zoom);
  return {
    scale,
    width: view.imageWidth * scale,
    height: view.imageHeight * scale,
  };
}

export function centeredOffset(view: Pick<AvatarCropView, "imageWidth" | "imageHeight" | "viewport" | "zoom">): {
  offsetX: number;
  offsetY: number;
} {
  const drawn = drawnSize(view);
  return {
    offsetX: (view.viewport - drawn.width) / 2,
    offsetY: (view.viewport - drawn.height) / 2,
  };
}

export function clampView(view: AvatarCropView): AvatarCropView {
  const zoom = clampZoom(view.zoom);
  const drawn = drawnSize({ ...view, zoom });
  return {
    ...view,
    zoom,
    offsetX: clampOffset(view.offsetX, drawn.width, view.viewport),
    offsetY: clampOffset(view.offsetY, drawn.height, view.viewport),
  };
}

export function viewAfterZoom(view: AvatarCropView, zoom: number): AvatarCropView {
  const nextZoom = clampZoom(zoom);
  const current = drawnSize(view);
  const next = drawnSize({ ...view, zoom: nextZoom });
  const centerX = (view.viewport / 2 - view.offsetX) / current.scale;
  const centerY = (view.viewport / 2 - view.offsetY) / current.scale;
  return clampView({
    ...view,
    zoom: nextZoom,
    offsetX: view.viewport / 2 - centerX * next.scale,
    offsetY: view.viewport / 2 - centerY * next.scale,
  });
}

export function cropSourceRect(view: AvatarCropView): { sx: number; sy: number; size: number } {
  const clamped = clampView(view);
  const drawn = drawnSize(clamped);
  return {
    sx: -clamped.offsetX / drawn.scale,
    sy: -clamped.offsetY / drawn.scale,
    size: clamped.viewport / drawn.scale,
  };
}
