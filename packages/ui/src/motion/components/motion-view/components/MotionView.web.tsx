import { useContext, useMemo } from "react";

import { useMvcController } from "@voloux/ui/core";

import { MotionConfigContext } from "../../../context/motion_config_context.js";
import { useReducedMotion } from "../../../hooks/use-reduced-motion/index.web.js";
import { useSupportsCssMotion } from "../../../hooks/use-supports-css-motion/index.js";
import { MotionViewController } from "../controllers/motion_view_controller.js";

import type { CSSProperties, ReactElement } from "react";

import type { MotionViewProps } from "../types/motion_view_props.js";
import type { MotionViewState } from "../types/motion_view_state.js";

export function MotionView(props: MotionViewProps): ReactElement {
  const {
    children,
    scale,
    scaleX,
    scaleY,
    rotate,
    delayMs,
    opacity,
    translateX,
    translateY,
    initial,
    className,
    testID,
    style,
  } = props;

  const motionConfig = useContext(MotionConfigContext);
  const systemReducedMotion = useReducedMotion({ systemOnly: true });
  const supportsCssMotion = useSupportsCssMotion();

  const [state] = useMvcController<MotionViewState, MotionViewController>(
    () =>
      new MotionViewController({
        props,
        motionConfig,
        systemReducedMotion,
        allowCssInitial: true,
        supportsCssMotion,
      }),
    (controller) => {
      controller.sync({
        props,
        motionConfig,
        systemReducedMotion,
        allowCssInitial: true,
        supportsCssMotion,
      });
    },
  );

  const computedStyle = useMemo<CSSProperties>(
    () =>
      MotionViewController.buildWebStyle(
        { scale, scaleX, scaleY, rotate, delayMs, opacity, translateX, translateY, initial, style },
        state,
      ),
    [
      delayMs,
      initial,
      opacity,
      rotate,
      scale,
      scaleX,
      scaleY,
      state,
      style,
      translateX,
      translateY,
    ],
  );

  return (
    <div
      className={className}
      data-motion-mode={state.timing.mode}
      data-testid={testID}
      style={computedStyle}
    >
      {children}
    </div>
  );
}
