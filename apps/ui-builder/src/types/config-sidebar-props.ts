import type { BuilderConfigState } from "./builder-config-state";

export interface ConfigSidebarProps {
  readonly state: BuilderConfigState;
  readonly collapsed: boolean;
  readonly widthPx: number;
  readonly onToggleCollapse: () => void;
  readonly onResizeWidth: (nextWidth: number) => void;
}
