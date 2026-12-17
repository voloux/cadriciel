import type { BuilderViewportMode } from "../../../builder-config/index.ts";

export const sidebarViewportOptions: ReadonlyArray<{
  readonly id: BuilderViewportMode;
  readonly label: string;
}> = [
  { id: "full", label: "Full" },
  { id: "desktop", label: "1280" },
  { id: "tablet", label: "820" },
  { id: "mobile", label: "412" },
];
