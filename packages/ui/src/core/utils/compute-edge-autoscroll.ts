export function computeEdgeAutoscroll(options: {
  readonly pointerPos: number;
  readonly containerStart: number;
  readonly containerEnd: number;
  readonly edgePx?: number | undefined;
  readonly maxSpeedPxPerFrame?: number | undefined;
}): number {
  const edgePx = Math.max(0, options.edgePx ?? 48);
  const maxSpeedPxPerFrame = Math.max(0, options.maxSpeedPxPerFrame ?? 16);
  const containerSpan = options.containerEnd - options.containerStart;

  if (edgePx === 0 || maxSpeedPxPerFrame === 0 || containerSpan <= 0) {
    return 0;
  }

  const effectiveEdge = Math.min(edgePx, containerSpan / 2);
  const distFromStart = options.pointerPos - options.containerStart;
  if (distFromStart < effectiveEdge) {
    const ratio = Math.min(1, Math.max(0, (effectiveEdge - distFromStart) / effectiveEdge));
    return -(ratio * ratio * maxSpeedPxPerFrame);
  }

  const distFromEnd = options.containerEnd - options.pointerPos;
  if (distFromEnd < effectiveEdge) {
    const ratio = Math.min(1, Math.max(0, (effectiveEdge - distFromEnd) / effectiveEdge));
    return ratio * ratio * maxSpeedPxPerFrame;
  }

  return 0;
}
