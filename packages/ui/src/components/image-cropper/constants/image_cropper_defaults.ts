export const imageCropperDefaults = {
  minZoom: 1,
  maxZoom: 3,
  zoomStep: 0.25,
  straightenStep: 5,
  minStraighten: -45,
  maxStraighten: 45,
  cropInset: 12,
  minCropDim: 64,
  keyboardPanStep: 12,
  keyboardResizeStep: 8,
  fallbackStageWidth: 280,
} as const;
