import type { BuilderControlTab } from "../../../builder-config/index.ts";

export const sidebarTabs: ReadonlyArray<{
  readonly id: BuilderControlTab;
  readonly label: string;
}> = [
  { id: "presets-color", label: "Color" },
  { id: "surface", label: "Surface" },
  { id: "type-geo", label: "Type & Geo" },
  { id: "motion", label: "Motion" },
  { id: "interaction", label: "Interaction" },
  { id: "layout-defaults", label: "Layout & Defaults" },
  { id: "json-audit", label: "JSON & Audit" },
];
