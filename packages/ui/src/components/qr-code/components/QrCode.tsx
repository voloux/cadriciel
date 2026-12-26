import { useMemo } from "react";

import { useMvcController } from "@voloux/ui/core";
import { Box, TextPrimitive, VectorCanvas } from "@voloux/ui/primitives";
import { SurfaceFrame, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { qrDefaultOptions } from "../constants/qr_default_options.js";
import { QrCodeController } from "../controllers/qr_code_controller.js";
import { QrCodeStyleResolver } from "../styles/qr_code_style_resolver.js";

import type { ReactElement } from "react";

import type { QrCodeProps } from "../types/qr_code_props.js";
import type { QrCodeState } from "../types/qr_code_state.js";

export function QrCode(props: QrCodeProps): ReactElement {
  const {
    value,
    size = qrDefaultOptions.size,
    errorCorrection,
    rounded = false,
    logo,
    foregroundColor = qrDefaultOptions.foregroundColor,
    backgroundColor = qrDefaultOptions.backgroundColor,
    quietZone = qrDefaultOptions.quietZone,
    ariaLabel,
    id,
    testId,
    style,
    ref,
  } = props;

  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const hasLogo = logo !== undefined;

  const [state] = useMvcController<QrCodeState, QrCodeController>(
    () =>
      new QrCodeController({
        value,
        size,
        errorCorrection,
        rounded,
        hasLogo,
        foregroundColor,
        backgroundColor,
        quietZone,
        ariaLabel,
      }),
    (activeController) => {
      activeController.syncOptions({
        value,
        size,
        errorCorrection,
        rounded,
        hasLogo,
        foregroundColor,
        backgroundColor,
        quietZone,
        ariaLabel,
      });
    },
  );

  const styles = useMemo(
    () => QrCodeStyleResolver.resolve({ tokens, config, state, style }),
    [tokens, config, state, style],
  );

  return (
    <SurfaceFrame
      fill={state.backgroundColor}
      id={id}
      radius={tokens.radii.md}
      ref={ref}
      style={styles.rootStyle}
      testID={testId}
      tier="raised"
    >
      <Box style={styles.squareStyle}>
        <VectorCanvas
          ariaHidden={state.isOverCapacity ? true : undefined}
          ariaLabel={state.isOverCapacity ? undefined : state.resolvedAriaLabel}
          height={state.safeSize}
          paths={state.paths}
          role={state.isOverCapacity ? undefined : "img"}
          style={styles.canvasStyle}
          testId={testId !== undefined ? `${testId}-svg` : undefined}
          width={state.safeSize}
        />
      </Box>

      {state.isOverCapacity ? (
        <Box
          role="alert"
          style={styles.errorContainerStyle}
          testId={testId !== undefined ? `${testId}-error` : undefined}
        >
          <TextPrimitive as="span" style={styles.errorTextStyle}>
            Content is too long to encode as a QR code
          </TextPrimitive>
        </Box>
      ) : null}

      {state.showLogo ? (
        <Box
          style={styles.logoSlotStyle}
          testId={testId !== undefined ? `${testId}-logo` : undefined}
        >
          {logo}
        </Box>
      ) : null}
    </SurfaceFrame>
  );
}
