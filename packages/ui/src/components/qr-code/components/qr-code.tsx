import { useMemo } from "react";

import { useReducedMotion } from "@voloux/motion";
import { Box, VectorCanvas } from "@voloux/primitives";
import { useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { buildQrPaths } from "../utils/build-qr-paths.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";

import type { QrCodeProps } from "../types/qr-code-props.js";

const DEFAULT_QR_SIZE = 180;
const HIGH_CONTRAST_FG = "#09090b";
const HIGH_CONTRAST_BG = "#ffffff";

export function QrCode(props: QrCodeProps): ReactElement {
  const {
    value,
    size = DEFAULT_QR_SIZE,
    errorCorrection = "M",
    rounded = false,
    logo,
    foregroundColor = HIGH_CONTRAST_FG,
    backgroundColor = HIGH_CONTRAST_BG,
    quietZone = 4,
    ariaLabel,
    id,
    testId,
    style,
    ref,
  } = props;

  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const safeSize = Math.max(64, Math.round(size));
  const hasLogo = logo !== undefined;

  const paths = useMemo(
    () =>
      buildQrPaths({
        value,
        size: safeSize,
        errorCorrection,
        rounded,
        foregroundColor,
        backgroundColor,
        quietZone: Math.max(0, Math.floor(quietZone)),
        clearCenter: hasLogo,
      }),
    [
      value,
      safeSize,
      errorCorrection,
      rounded,
      foregroundColor,
      backgroundColor,
      quietZone,
      hasLogo,
    ],
  );

  const rootStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      position: "relative",
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      width: safeSize,
      height: safeSize,
      borderRadius: tokens.radii.md,
      overflow: "hidden",
      backgroundColor,
      boxSizing: "border-box",
      animation: reducedMotion
        ? undefined
        : "vx-scale-in var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)",
    };
    if (style !== undefined) {
      return { ...base, ...style };
    }
    return base;
  }, [safeSize, tokens.radii.md, backgroundColor, reducedMotion, style]);

  const logoBoxSize = Math.round(safeSize * 0.24);

  return (
    <Box id={id} ref={ref} style={rootStyle} testId={testId}>
      <VectorCanvas
        ariaLabel={ariaLabel ?? `QR code for ${value}`}
        height={safeSize}
        paths={paths}
        role="img"
        testId={testId !== undefined ? `${testId}-svg` : undefined}
        width={safeSize}
      />

      {hasLogo ? (
        <Box
          style={{
            position: "absolute",
            width: logoBoxSize,
            height: logoBoxSize,
            borderRadius: tokens.radii.sm,
            backgroundColor,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 4,
            boxSizing: "border-box",
          }}
          testId={testId !== undefined ? `${testId}-logo` : undefined}
        >
          {logo}
        </Box>
      ) : null}
    </Box>
  );
}
