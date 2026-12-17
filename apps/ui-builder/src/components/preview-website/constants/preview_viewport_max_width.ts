import type { BuilderViewportMode } from "../../../builder-config/index.ts";

export const previewViewportMaxWidth: Readonly<Record<BuilderViewportMode, number | undefined>> = {
  full: undefined,
  desktop: 1280,
  tablet: 820,
  mobile: 412,
};
