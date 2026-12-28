import type { NativeGridTemplate } from "./native_grid_template.js";

/** How a grid is laid out with flex boxes. */
export interface NativeGridPlan extends NativeGridTemplate {
  /** The grid is only as wide as its content, so its columns cannot share a known width. */
  readonly hugsContent: boolean;
  readonly alignItems: string | undefined;
  readonly justifyItems: string | undefined;
  readonly columnGap: number;
  readonly rowGap: number;
}
