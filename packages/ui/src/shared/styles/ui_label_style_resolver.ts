import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

/** Casing and tracking of UI labels such as tabs, chips, form labels, and table headers. */
export class UiLabelStyleResolver {
  static readonly #UPPERCASE: Pick<PrimitiveStyle, "textTransform" | "letterSpacing"> = {
    textTransform: "uppercase",
    letterSpacing: "0.04em",
  };

  static resolve(
    config: ResolvedVolouxConfig,
  ): Pick<PrimitiveStyle, "textTransform" | "letterSpacing"> {
    return config.typography.uiTransform === "uppercase" ? UiLabelStyleResolver.#UPPERCASE : {};
  }

  /** The labels of the small buttons inside other components, cased like those of `Button`. */
  static resolveButton(
    config: ResolvedVolouxConfig,
  ): Pick<PrimitiveStyle, "textTransform" | "letterSpacing"> {
    return config.defaults.button.textTransform === "uppercase"
      ? UiLabelStyleResolver.#UPPERCASE
      : UiLabelStyleResolver.resolve(config);
  }

  /** The badges inside other components, cased like `Badge`. */
  static resolveBadge(
    config: ResolvedVolouxConfig,
  ): Pick<PrimitiveStyle, "textTransform" | "letterSpacing"> {
    return config.defaults.badge.textTransform === "uppercase"
      ? UiLabelStyleResolver.#UPPERCASE
      : UiLabelStyleResolver.resolve(config);
  }
}
