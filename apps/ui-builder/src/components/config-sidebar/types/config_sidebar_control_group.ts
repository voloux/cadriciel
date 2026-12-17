import type { ConfigControlDefinition } from "../../../builder-config/index.ts";

export interface ConfigSidebarControlGroup {
  readonly group: string;
  readonly items: readonly ConfigControlDefinition[];
}
