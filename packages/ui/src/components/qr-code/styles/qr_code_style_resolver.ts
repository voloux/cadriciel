import { BaseStyleResolver } from "@voloux/ui/core";

import { FittedWidthStyleResolver } from "../../../shared/index.js";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { QrCodeStyleInput } from "../types/qr_code_style_input.js";
import type { QrCodeStyles } from "../types/qr_code_styles.js";

export class QrCodeStyleResolver extends BaseStyleResolver<QrCodeStyleInput, QrCodeStyles> {
  static resolve(input: QrCodeStyleInput): QrCodeStyles {
    const { tokens, config, state, style } = input;
    const logoSize = `${String(Math.round(state.logoShare * 1000) / 10)}%`;
    const baseRootStyle: PrimitiveStyle = {
      position: "relative",
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      ...FittedWidthStyleResolver.resolveGiven(state.safeSize),
      overflow: "hidden",
      boxSizing: "border-box",
    };

    return {
      rootStyle: style !== undefined ? { ...baseRootStyle, ...style } : baseRootStyle,
      // A code that is cut off cannot be scanned, so in a narrow container it gets smaller as a
      // whole. On the root, React Native would take the height from the width without its limit.
      squareStyle: { width: "100%", aspectRatio: "1 / 1" },
      canvasStyle: { display: "block", width: "100%", height: "100%" },
      errorContainerStyle: {
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: tokens.spacing["3"] ?? 12,
        boxSizing: "border-box",
      },
      errorTextStyle: {
        fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
        fontSize: tokens.typography.xs.fontSize,
        lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
        color: state.foregroundColor,
        textAlign: "center",
      },
      logoSlotStyle: {
        position: "absolute",
        width: logoSize,
        height: logoSize,
        borderRadius: tokens.radii.sm,
        backgroundColor: state.backgroundColor,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: tokens.spacing["1"] ?? 4,
        boxSizing: "border-box",
      },
    };
  }

  resolve(input: QrCodeStyleInput): QrCodeStyles {
    return QrCodeStyleResolver.resolve(input);
  }
}
