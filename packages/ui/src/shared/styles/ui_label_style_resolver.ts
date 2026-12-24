import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

/** Casing and tracking of UI labels such as tabs, chips, form labels, and table headers. */
export class UiLabelStyleResolver {
  static resolve(
    config: ResolvedVolouxConfig,
  ): Pick<PrimitiveStyle, "textTransform" | "letterSpacing"> {
    return config.typography.uiTransform === "uppercase"
      ? { textTransform: "uppercase", letterSpacing: "0.04em" }
      : {};
  }
}
