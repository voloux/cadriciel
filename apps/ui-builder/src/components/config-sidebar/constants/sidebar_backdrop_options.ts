import type { BuilderBackdropMode } from "../../../builder-config/index.ts";

export const sidebarBackdropOptions: ReadonlyArray<{
  readonly id: BuilderBackdropMode;
  readonly label: string;
}> = [
  { id: "auto", label: "Auto" },
  { id: "canvas", label: "Flat" },
  { id: "ambient-mesh", label: "Mesh" },
];
