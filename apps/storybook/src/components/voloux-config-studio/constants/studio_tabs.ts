import type { StudioTabDefinition } from "../types/studio_tab_definition.js";

export const studioTabs: readonly StudioTabDefinition[] = [
  { id: "core", label: "Core & Color" },
  { id: "surface", label: "Surface & Optics" },
  { id: "type-geo", label: "Type & Geometry" },
  { id: "motion", label: "Motion & Input" },
  { id: "layout", label: "Layout & Defaults" },
  { id: "tokens", label: "Tokens & CSS" },
  { id: "json", label: "JSON & Audit" },
];
