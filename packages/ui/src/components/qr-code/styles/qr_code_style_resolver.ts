import { BaseStyleResolver } from "@voloux/ui/core";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { QrCodeStyleInput } from "../types/qr_code_style_input.js";
import type { QrCodeStyles } from "../types/qr_code_styles.js";

export class QrCodeStyleResolver extends BaseStyleResolver<QrCodeStyleInput, QrCodeStyles> {
  static resolve(input: QrCodeStyleInput): QrCodeStyles {
    const { tokens, config, state, style } = input;
    const baseRootStyle: PrimitiveStyle = {
      position: "relative",
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      width: state.safeSize,
      height: state.safeSize,
      overflow: "hidden",
      backgroundColor: state.backgroundColor,
      boxSizing: "border-box",
    };

    const logoBoxSize = Math.round(state.safeSize * 0.24);

    return {
      rootStyle: style !== undefined ? { ...baseRootStyle, ...style } : baseRootStyle,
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
        width: logoBoxSize,
        height: logoBoxSize,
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
