import { useMemo } from "react";

import { Box, TextPrimitive, VectorCanvas } from "@voloux/ui/primitives";
import { SurfaceFrame, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { buildQrPaths } from "../utils/build-qr-paths.js";
import { countUtf8Bytes } from "../utils/count-utf8-bytes.js";
import { resolveQrErrorCorrection } from "../utils/resolve-qr-error-correction.js";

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
    errorCorrection,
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
  const safeSize = Math.max(64, Math.round(size));
  const hasLogo = logo !== undefined;

  // A logo blanks ~12% of the modules, which only the "Q"/"H" levels can recover from.
  const requestedCorrection = errorCorrection ?? (hasLogo ? "H" : "M");
  const resolvedCorrection = useMemo(
    () => resolveQrErrorCorrection(countUtf8Bytes(value), requestedCorrection),
    [value, requestedCorrection],
  );
  const isOverCapacity = resolvedCorrection === null;
  const showLogo = hasLogo && !isOverCapacity;

  const paths = useMemo(() => {
    if (resolvedCorrection === null) {
      // Encoding would truncate the payload and produce a code for a different value.
      return [
        {
          d: `M 0 0 L ${String(safeSize)} 0 L ${String(safeSize)} ${String(safeSize)} L 0 ${String(safeSize)} Z`,
          fill: backgroundColor,
        },
      ];
    }
    return buildQrPaths({
      value,
      size: safeSize,
      errorCorrection: resolvedCorrection,
      rounded,
      foregroundColor,
      backgroundColor,
      quietZone: Math.max(0, Math.floor(quietZone)),
      clearCenter: hasLogo,
    });
  }, [
    value,
    safeSize,
    resolvedCorrection,
    rounded,
    foregroundColor,
    backgroundColor,
    quietZone,
    hasLogo,
  ]);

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
        ariaHidden={isOverCapacity ? true : undefined}
        ariaLabel={isOverCapacity ? undefined : (ariaLabel ?? `QR code for ${value}`)}
        height={safeSize}
        paths={paths}
        role={isOverCapacity ? undefined : "img"}
        testId={testId !== undefined ? `${testId}-svg` : undefined}
        width={safeSize}
      />

      {isOverCapacity ? (
        <Box
          role="alert"
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: tokens.spacing["3"] ?? 12,
            boxSizing: "border-box",
          }}
          testId={testId !== undefined ? `${testId}-error` : undefined}
        >
          <TextPrimitive
            as="span"
            style={{
              fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
              fontSize: tokens.typography.xs.fontSize,
              lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
              color: foregroundColor,
              textAlign: "center",
            }}
          >
            Content is too long to encode as a QR code
          </TextPrimitive>
        </Box>
      ) : null}

      {showLogo ? (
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
            padding: tokens.spacing["1"] ?? 4,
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
