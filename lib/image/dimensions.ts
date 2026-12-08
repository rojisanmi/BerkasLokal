export function clampDimension(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.max(1, Math.min(8000, Math.round(value)));
}

function assertSource(srcW: number, srcH: number) {
  if (srcW <= 0 || srcH <= 0) return { width: 1, height: 1 };
  return null;
}

export function sizeFromWidth(srcW: number, srcH: number, width: number) {
  return assertSource(srcW, srcH) ?? {
    width: clampDimension(width),
    height: clampDimension((srcH / srcW) * clampDimension(width)),
  };
}

export function sizeFromHeight(srcW: number, srcH: number, height: number) {
  return assertSource(srcW, srcH) ?? {
    height: clampDimension(height),
    width: clampDimension((srcW / srcH) * clampDimension(height)),
  };
}

export function sizeFromPercent(srcW: number, srcH: number, percent: number) {
  const empty = assertSource(srcW, srcH);
  if (empty) return empty;
  const scale = Math.min(100, Math.max(1, percent)) / 100;
  return {
    width: clampDimension(srcW * scale),
    height: clampDimension(srcH * scale),
  };
}

export function sizeFromMaxEdge(srcW: number, srcH: number, maxEdge: number) {
  const empty = assertSource(srcW, srcH);
  if (empty) return empty;
  const max = clampDimension(maxEdge);
  const longest = Math.max(srcW, srcH);
  if (longest <= max) {
    return { width: clampDimension(srcW), height: clampDimension(srcH) };
  }
  const scale = max / longest;
  return {
    width: clampDimension(srcW * scale),
    height: clampDimension(srcH * scale),
  };
}

export function capArea(width: number, height: number, maxPixels = 16_000_000) {
  const w = clampDimension(width);
  const h = clampDimension(height);
  if (w * h <= maxPixels) return { width: w, height: h, capped: false };
  const scale = Math.sqrt(maxPixels / (w * h));
  return {
    width: clampDimension(w * scale),
    height: clampDimension(h * scale),
    capped: true,
  };
}

export function fitInside(srcW: number, srcH: number, boxW: number, boxH: number) {
  const scale = Math.min(1, boxW / srcW, boxH / srcH);
  return { width: srcW * scale, height: srcH * scale };
}
