import type { BootstrapIconName } from "./bootstrap_icon_name.js";

export interface IconState {
  readonly name: BootstrapIconName;
  readonly size: number;
  readonly color: string;
}
