export function resolveCarouselIndex(
  targetIndex: number,
  slideCount: number,
  loop: boolean,
): number {
  if (slideCount <= 0) {
    return 0;
  }
  if (loop) {
    return ((targetIndex % slideCount) + slideCount) % slideCount;
  }
  return Math.max(0, Math.min(slideCount - 1, targetIndex));
}
