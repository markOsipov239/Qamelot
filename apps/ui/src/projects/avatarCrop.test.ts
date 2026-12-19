import assert from "node:assert/strict";
import test from "node:test";

import {
  avatarViewport,
  centeredOffset,
  clampView,
  coverScale,
  cropSourceRect,
  viewAfterZoom,
} from "./avatarCrop.ts";

test("a wide image covers the square by its height", () => {
  assert.equal(coverScale(400, 200, avatarViewport), avatarViewport / 200);
});

test("the crop stays inside the image after a pan past the edge", () => {
  const view = clampView({
    imageWidth: 400,
    imageHeight: 200,
    viewport: avatarViewport,
    zoom: 1,
    offsetX: 40,
    offsetY: -400,
  });
  const crop = cropSourceRect(view);
  assert.equal(view.offsetX, 0);
  assert.ok(crop.sx >= 0);
  assert.ok(crop.sy >= 0);
  assert.ok(crop.sx + crop.size <= 400);
  assert.ok(crop.sy + crop.size <= 200);
});

test("the first view is centered and takes the largest square that fits", () => {
  const start = {
    imageWidth: 400,
    imageHeight: 200,
    viewport: avatarViewport,
    zoom: 1,
    ...centeredOffset({
      imageWidth: 400,
      imageHeight: 200,
      viewport: avatarViewport,
      zoom: 1,
    }),
  };
  const crop = cropSourceRect(start);
  assert.equal(crop.size, 200);
  assert.equal(crop.sx, 100);
  assert.equal(crop.sy + 0, 0);
});

test("zoom keeps the viewport center on the same image point", () => {
  const start = clampView({
    imageWidth: 400,
    imageHeight: 400,
    viewport: avatarViewport,
    zoom: 1,
    ...centeredOffset({
      imageWidth: 400,
      imageHeight: 400,
      viewport: avatarViewport,
      zoom: 1,
    }),
  });
  const zoomed = viewAfterZoom(start, 2);
  const before = cropSourceRect(start);
  const after = cropSourceRect(zoomed);
  assert.equal(after.size, before.size / 2);
  assert.equal(after.sx + after.size / 2, before.sx + before.size / 2);
  assert.equal(after.sy + after.size / 2, before.sy + before.size / 2);
});
