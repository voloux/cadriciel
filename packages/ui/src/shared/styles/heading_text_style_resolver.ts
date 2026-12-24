import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

/**
 * Type styling shared by headings and by the titles of dialogs, bars, and panels, so all of them
 * follow the heading font role, tracking, casing, and wrapping from the configuration.
 */
export class HeadingTextStyleResolver {
  static resolve(
    config: ResolvedVolouxConfig,
    scale: CompiledTokenSet["typography"]["lg"],
  ): PrimitiveStyle {
    const { fontFamily, roles, headingLetterSpacing, headingTransform, textWrapHeadings } =
      config.typography;
    return {
      fontFamily: fontFamily[roles.heading].join(", "),
      fontSize: scale.fontSize,
      lineHeight: `${String(scale.lineHeight)}px`,
      letterSpacing: `${String(headingLetterSpacing ?? scale.letterSpacing)}em`,
      textTransform: headingTransform === "uppercase" ? "uppercase" : undefined,
      textWrap: textWrapHeadings,
    };
  }
}
