import type { BuilderControlTab } from "./builder_control_tab.ts";

export interface BaseControlDefinition {
  readonly path: string;
  readonly resolvedPath?: string | undefined;
  readonly label: string;
  readonly group: string;
  readonly tab: Exclude<BuilderControlTab, "json-audit">;
  readonly optional?: boolean | undefined;
  readonly keywords?: readonly string[] | undefined;
}
