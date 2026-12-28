import { BaseStyleResolver } from "@voloux/ui/core";
import { TextScaleResolver, TonalFillResolver } from "@voloux/ui/tokens";

import { BorderStyleResolver, BoxStyleResolver } from "../../../shared/index.js";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { InlineCodeStyleInput } from "../types/inline_code_style_input.js";
import type { InlineCodeStyles } from "../types/inline_code_styles.js";

export class InlineCodeStyleResolver extends BaseStyleResolver<
  InlineCodeStyleInput,
  InlineCodeStyles
> {
  /** Longer words, such as paths and hashes, would hold a narrow column open. */
  static readonly #LONGEST_WHOLE_WORD = 24;
  /** Code up to this length, such as `npm run dev`, stays in one piece beside other content. */
  static readonly #LONGEST_UNSHRUNK_CODE = 16;
  static readonly #TEXT_STYLE =
    /^(?:color$|font|letterSpacing|lineHeight|overflow|text|white|word)/u;

  static resolve(input: InlineCodeStyleInput): InlineCodeStyles {
    const { tokens, config, scheme, state, style, text = "" } = input;
    const scale = tokens.typography[state.size];
    const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
    const ramp = schemeTokens.ramps[state.tone];
    const color = state.tone === "neutral" ? schemeTokens.foreground : ramp.step11;
    const pillBg = TonalFillResolver.resolve(
      schemeTokens,
      state.hovered && state.copyable ? "medium" : "subtle",
      state.tone,
    );
    const pillBorder = state.tone === "neutral" ? schemeTokens.borderSubtle : ramp.step6;

    const box = BoxStyleResolver.split(style);
    const surfaceEntries = Object.entries(box.surface);
    const ownTextStyle: PrimitiveStyle = Object.fromEntries(
      surfaceEntries.filter(([key]) => InlineCodeStyleResolver.#TEXT_STYLE.test(key)),
    );
    const ownChipStyle: PrimitiveStyle = Object.fromEntries(
      surfaceEntries.filter(([key]) => !InlineCodeStyleResolver.#TEXT_STYLE.test(key)),
    );
    const hasLongWord = text
      .split(/\s+/u)
      .some((word) => word.length > InlineCodeStyleResolver.#LONGEST_WHOLE_WORD);

    const flexShrink =
      text.length <= InlineCodeStyleResolver.#LONGEST_UNSHRUNK_CODE ? 0 : undefined;

    const codeStyle: PrimitiveStyle = {
      fontFamily: config.typography.fontFamily.mono.join(", "),
      fontSize: scale.fontSize,
      lineHeight: `${String(scale.lineHeight)}px`,
      color,
      minWidth: 0,
      overflowWrap: hasLongWord ? "anywhere" : "break-word",
      ...ownTextStyle,
    };

    const padX = tokens.spacing["1"] ?? 4;
    const padY = Math.max(1, Math.round((tokens.spacing["1"] ?? 4) / 2));

    const chipStyle: PrimitiveStyle = {
      position: "relative",
      display: "inline-flex",
      alignItems: "baseline",
      width: "fit-content",
      flexShrink,
      // Next to long text, a word that may break anywhere would end up with one letter per line.
      minWidth: hasLongWord ? TextScaleResolver.resolveRoom(tokens, 96) : undefined,
      maxWidth: "100%",
      boxSizing: "border-box",
      paddingInline: padX + 2,
      paddingBlock: padY,
      borderRadius: tokens.radii.xs,
      ...BorderStyleResolver.resolve(tokens, schemeTokens, pillBorder),
      backgroundColor: pillBg,
      verticalAlign: "baseline",
      transition: state.reducedMotion
        ? undefined
        : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
      ...(state.copyable ? box.fill : box.outer),
      ...ownChipStyle,
    };

    const copiedBadgeStyle: PrimitiveStyle = {
      position: "absolute",
      bottom: "calc(100% + 4px)",
      // Physical `left` on purpose: the -50% translate is physical, so a logical inset
      // would push the tooltip off-centre in RTL.
      left: "50%",
      transform: "translateX(-50%)",
      display: "inline-flex",
      alignItems: "center",
      gap: tokens.spacing["0.5"] ?? 2,
      paddingInline: tokens.spacing["1.5"] ?? 6,
      paddingBlock: tokens.spacing["0.5"] ?? 2,
      borderRadius: tokens.radii.xs,
      backgroundColor: schemeTokens.ramps.success.step3,
      ...BorderStyleResolver.resolve(tokens, schemeTokens, schemeTokens.ramps.success.step7),
      whiteSpace: "nowrap",
      pointerEvents: "none",
      zIndex: config.layout.zIndex.tooltip,
      animation: state.reducedMotion
        ? undefined
        : "vx-fade-in var(--vx-motion-duration-fast) var(--vx-motion-ease-enter) both",
    };

    const copiedTextStyle: PrimitiveStyle = {
      fontFamily: config.typography.fontFamily[config.typography.roles.body].join(", "),
      fontSize: tokens.typography.xs.fontSize,
      lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
      color: schemeTokens.ramps.success.step11,
    };

    const buttonStyle: PrimitiveStyle = {
      display: "inline-flex",
      alignItems: "baseline",
      width: "fit-content",
      flexShrink,
      padding: 0,
      borderRadius: tokens.radii.xs,
      borderWidth: 0,
      backgroundColor: "transparent",
      cursor: "pointer",
      ...box.outer,
    };

    const srStatusStyle: PrimitiveStyle = {
      position: "absolute",
      width: 1,
      height: 1,
      overflow: "hidden",
      opacity: 0,
      pointerEvents: "none",
    };

    return {
      chipStyle,
      codeStyle,
      copiedBadgeStyle,
      copiedTextStyle,
      buttonStyle,
      motionStyle: { display: "inline-flex", ...box.fill },
      srStatusStyle,
    };
  }

  resolve(input: InlineCodeStyleInput): InlineCodeStyles {
    return InlineCodeStyleResolver.resolve(input);
  }
}
