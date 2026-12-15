import { useMemo } from "react";

import { Box, VectorCanvas } from "@voloux/ui/primitives";
import { SurfaceFrame, useVolouxTokens } from "@voloux/ui/surface";

import { buildQrPaths } from "../utils/build-qr-paths.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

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

  const tokens = useVolouxTokens();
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
      overflow: "hidden",
      backgroundColor,
      boxSizing: "border-box",
    };
    if (style !== undefined) {
      return { ...base, ...style };
    }
    return base;
  }, [safeSize, backgroundColor, style]);

  const logoBoxSize = Math.round(safeSize * 0.24);

  return (
    <SurfaceFrame
      id={id}
      radius={tokens.radii.md}
      ref={ref}
      style={rootStyle}
      testID={testId}
      tier="raised"
    >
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
    </SurfaceFrame>
  );
}
