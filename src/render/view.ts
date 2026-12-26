/** Maps world metres (x right, y up) to canvas pixels (y down), keeping true proportions. */
export interface View {
  readonly scale: number;
  readonly ox: number;
  readonly oy: number;
}

export interface Box {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
}

/**
 * Fit a world box into a canvas of w × h pixels with padding, same scale on
 * both axes (no vertical exaggeration: a 20% slope looks like a 20% slope).
 * Extra room goes above the box, as sky.
 */
export function fitView(box: Box, w: number, h: number, pad = 12): View {
  const dx = Math.max(1e-6, box.maxX - box.minX);
  const dy = Math.max(1e-6, box.maxY - box.minY);
  const scale = Math.min((w - 2 * pad) / dx, (h - 2 * pad) / dy);
  const usedW = dx * scale;
  const ox = (w - usedW) / 2 - box.minX * scale;
  return { scale, ox, oy: groundOffset(box, h, scale, pad) };
}

export function toScreen(v: View, x: number, y: number): [number, number] {
  return [v.ox + x * v.scale, v.oy - y * v.scale];
}

export function toWorld(v: View, px: number, py: number): [number, number] {
  return [(px - v.ox) / v.scale, (v.oy - py) / v.scale];
}

/**
 * A camera that follows a point: true scale, at most `maxWidth` metres across,
 * keeping the point a little left of centre (the crew walks ahead of it) and
 * never showing past the box's ends.
 */
export function followView(box: Box, w: number, h: number, focusX: number, maxWidth: number, pad = 12): View {
  const boxW = box.maxX - box.minX;
  const boxH = box.maxY - box.minY;
  const viewW = Math.min(boxW, maxWidth);
  const scale = Math.min(w / viewW, (h - 2 * pad) / boxH);
  const visible = w / scale;
  let centre: number;
  if (visible >= boxW) centre = (box.minX + box.maxX) / 2;
  else centre = Math.min(box.maxX - visible / 2, Math.max(box.minX + visible / 2, focusX + visible * 0.22));
  return { scale, ox: w / 2 - centre * scale, oy: groundOffset(box, h, scale, pad) };
}

/** Spare height goes mostly to sky, a little to ground below, so the scene never sits on the bottom edge. */
function groundOffset(box: Box, h: number, scale: number, pad: number): number {
  const spare = Math.max(0, h - 2 * pad - (box.maxY - box.minY) * scale);
  return h - pad - spare * 0.25 + box.minY * scale;
}
