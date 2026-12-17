import type { BuilderConfigController, BuilderConfigState } from "../../../builder-config/index.ts";

export interface ConfigSidebarProps {
  readonly configState: Readonly<BuilderConfigState>;
  readonly configController: BuilderConfigController;
  readonly collapsed: boolean;
  readonly widthPx: number;
  readonly onToggleCollapse: () => void;
  readonly onResizeWidth: (nextWidth: number) => void;
}
