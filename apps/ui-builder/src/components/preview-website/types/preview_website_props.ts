import type { BuilderBackdropMode, BuilderViewportMode } from "../../../builder-config/index.ts";

export interface PreviewWebsiteProps {
  readonly backdropMode: BuilderBackdropMode;
  readonly viewportMode: BuilderViewportMode;
}
