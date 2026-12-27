import { useCallback, useContext, useMemo, useState } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { useReducedMotion } from "@voloux/ui/motion";
import { Box, PressablePrimitive, TextPrimitive, VectorCanvas } from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useSurfaceContent,
  useVolouxConfig,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { TonalFillResolver } from "@voloux/ui/tokens";

import { useShakeOnInvalid } from "../../../hooks/use-shake-on-invalid/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import {
  BorderStyleResolver,
  ButtonRadiusResolver,
  FittedWidthStyleResolver,
  FontWeightStyleResolver,
  InputSurfaceStyleResolver,
  KeyShortcutMatcher,
  MinimumWidth,
  UiLabelStyleResolver,
} from "../../../shared/index.js";
import { FormFieldContext, useFormFieldChange, useFormFieldValue } from "../../form-field/index.js";
import { SignaturePadController } from "../controllers/signature_pad_controller.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { SignatureCanvasPointerEvent } from "../types/signature_canvas_pointer_event.js";
import type { SignaturePadProps } from "../types/signature_pad_props.js";
import type { SignaturePadState } from "../types/signature_pad_state.js";

export function SignaturePad(props: SignaturePadProps): ReactElement {
  const config = useVolouxConfig();
  const { messages } = useVolouxMessages();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const formField = useContext(FormFieldContext);
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";

  const width = Math.max(160, Math.floor(props.width ?? 400));
  const height = Math.max(80, Math.floor(props.height ?? 180));
  const minStrokeWidth = props.minStrokeWidth ?? 1.5;
  const maxStrokeWidth = props.maxStrokeWidth ?? 4.5;
  const showBaseline = props.showBaseline !== false;
  const isDisabled = props.disabled === true || formField?.disabled === true;
  const isInvalid = props.invalid === true || formField?.invalid === true;
  const fieldFill = InputSurfaceStyleResolver.resolveFill(config, config.defaults.input.emphasis);
  const { activeTokens: fieldTokens } = useSurfaceContent({
    tier: "recessed",
    emphasis: config.defaults.input.emphasis,
    tone: isInvalid ? "danger" : "neutral",
    fill: fieldFill,
  });
  const shakeAnimation = useShakeOnInvalid(isInvalid, reducedMotion, config.motion.durationScale);
  const strokeColor = props.strokeColor ?? fieldTokens.foreground;
  const tactile = useTactileFeedback();

  const [hoveredAction, setHoveredAction] = useState<"undo" | "redo" | "clear" | "export" | null>(
    null,
  );
  const [pressedAction, setPressedAction] = useState<"undo" | "redo" | "clear" | "export" | null>(
    null,
  );

  const onChange = useFormFieldChange(props.onChange);
  const [state, controller] = useMvcController<SignaturePadState, SignaturePadController>(
    () => new SignaturePadController(width, height, minStrokeWidth, maxStrokeWidth),
    (instance) => {
      instance.syncOptions({
        width,
        height,
        minStrokeWidth,
        maxStrokeWidth,
        disabled: isDisabled,
        invalid: isInvalid,
        onChange,
        onExport: props.onExport,
      });
    },
  );

  const { strokes, canUndo, canRedo, activePoints, activePressure, drawing } = state;
  const shownPaths = useMemo(() => strokes.map((stroke) => stroke.d), [strokes]);
  useFormFieldValue(shownPaths, drawing);

  const handlePointerDown = useCallback(
    (event: SignatureCanvasPointerEvent): void => {
      controller.handlePointerDown(event);
    },
    [controller],
  );

  const handlePointerMove = useCallback(
    (event: SignatureCanvasPointerEvent): void => {
      controller.handlePointerMove(event);
    },
    [controller],
  );

  const finalizeStroke = useCallback(
    (event?: SignatureCanvasPointerEvent): void => {
      controller.finalizeStroke(event);
    },
    [controller],
  );

  const handleUndo = useCallback((): void => {
    if (controller.handleUndo()) {
      tactile.trigger("selection");
    }
  }, [controller, tactile]);

  const handleRedo = useCallback((): void => {
    if (controller.handleRedo()) {
      tactile.trigger("selection");
    }
  }, [controller, tactile]);

  const handleClear = useCallback((): void => {
    if (controller.handleClear()) {
      tactile.trigger("impactLight");
    }
  }, [controller, tactile]);

  const handleExport = useCallback((): void => {
    if (controller.handleExport()) {
      tactile.trigger("success");
    }
  }, [controller, tactile]);

  const handleRootKeyDown = useCallback(
    (event: {
      readonly key: string;
      readonly code?: string | undefined;
      readonly metaKey: boolean;
      readonly ctrlKey: boolean;
      readonly shiftKey: boolean;
      readonly preventDefault: () => void;
    }): void => {
      if (isDisabled) {
        return;
      }
      if ((event.metaKey || event.ctrlKey) && KeyShortcutMatcher.matchesKey(event, "z")) {
        event.preventDefault();
        if (event.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
        return;
      }
      if (event.ctrlKey && KeyShortcutMatcher.matchesKey(event, "y")) {
        event.preventDefault();
        handleRedo();
      }
    },
    [handleRedo, handleUndo, isDisabled],
  );

  const vectorPaths = useMemo(
    () =>
      SignaturePadController.buildVectorPaths({
        strokes,
        activePoints,
        activePressure,
        drawing,
        width,
        height,
        minStrokeWidth,
        maxStrokeWidth,
        showBaseline,
        strokeColor,
        baselineActiveColor: fieldTokens.ramps.brand.step9,
        baselineRestColor: fieldTokens.ramps.neutral.step6,
      }),
    [
      activePoints,
      activePressure,
      drawing,
      height,
      maxStrokeWidth,
      minStrokeWidth,
      fieldTokens.ramps.brand.step9,
      fieldTokens.ramps.neutral.step6,
      showBaseline,
      strokeColor,
      strokes,
      width,
    ],
  );

  const rootStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "inline-flex",
      flexDirection: "column",
      gap: tokens.spacing["2"] ?? 8,
      ...FittedWidthStyleResolver.resolve(width),
      // The app's own width holds next to long text. The usual one gives way.
      flexShrink: props.width === undefined ? undefined : 0,
      boxSizing: "border-box",
      fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [
    config.typography.fontFamily,
    config.typography.roles.ui,
    props.style,
    props.width,
    width,
    tokens.spacing,
  ]);

  const isActiveDrawing = drawing && !isDisabled;
  const canvasSurfaceState = controller.deriveCanvasSurfaceState();

  return (
    <Box
      ariaDescribedBy={formField?.describedBy}
      ariaInvalid={isInvalid ? true : undefined}
      ariaLabel={
        props.ariaLabel ?? (formField?.labelId === undefined ? "Signature pad" : undefined)
      }
      ariaLabelledBy={props.ariaLabel === undefined ? formField?.labelId : undefined}
      id={props.id ?? formField?.fieldId}
      onKeyDown={handleRootKeyDown}
      role="group"
      style={rootStyle}
      tabIndex={isDisabled ? undefined : 0}
      testId={props.testId}
    >
      <SurfaceFrame
        emphasis={config.defaults.input.emphasis}
        fill={fieldFill}
        focused={isActiveDrawing}
        invalid={isInvalid}
        radius={InputSurfaceStyleResolver.resolveRadius(tokens, config.defaults.input.shape, true)}
        state={canvasSurfaceState}
        style={{
          overflow: "hidden",
          transition: reducedMotion
            ? undefined
            : "border-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), box-shadow var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
          animation: shakeAnimation,
          ...InputSurfaceStyleResolver.resolveSurfaceStyle(config, schemeTokens, {
            emphasis: config.defaults.input.emphasis,
            state: canvasSurfaceState,
            invalid: isInvalid,
            borderless: false,
          }),
        }}
        tier="recessed"
        tone={isInvalid ? "danger" : "neutral"}
      >
        <Box
          ariaLabel={props.ariaLabel ?? "Signature pad"}
          onLostPointerCapture={finalizeStroke}
          onPointerCancel={finalizeStroke}
          onPointerDown={handlePointerDown}
          onPointerLeave={finalizeStroke}
          onPointerMove={handlePointerMove}
          onPointerUp={finalizeStroke}
          role="application"
          style={{
            position: "relative",
            width: "100%",
            maxWidth: width,
            height,
            userSelect: "none",
            touchAction: "none",
            cursor: isDisabled ? "not-allowed" : "crosshair",
          }}
          testId={props.testId !== undefined ? `${props.testId}-canvas` : undefined}
        >
          {strokes.length === 0 && activePoints.length === 0 ? (
            <Box
              ariaHidden
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                paddingBottom: Math.round(height * 0.14),
                pointerEvents: "none",
              }}
            >
              <TextPrimitive
                as="span"
                style={{
                  fontSize: tokens.typography.sm.fontSize,
                  color: fieldTokens.foregroundMuted,
                  userSelect: "none",
                }}
              >
                Sign here
              </TextPrimitive>
            </Box>
          ) : null}
          <VectorCanvas
            ariaLabel="Signature strokes"
            height={height}
            paths={vectorPaths}
            style={{ display: "block", width: "100%", height: "100%" }}
            testId={props.testId !== undefined ? `${props.testId}-svg` : undefined}
            viewBox={`0 0 ${String(width)} ${String(height)}`}
            width={width}
          />
        </Box>
      </SurfaceFrame>

      <Box
        style={{
          display: "flex",
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: tokens.spacing["2"] ?? 8,
        }}
      >
        <Box
          style={{
            display: "flex",
            flexDirection: "row",
            flexWrap: "wrap",
            gap: tokens.spacing["1.5"] ?? 6,
          }}
        >
          <PressablePrimitive
            ariaLabel="Undo stroke"
            disabled={isDisabled || !canUndo}
            onHoverIn={() => {
              if (!isDisabled && canUndo) {
                setHoveredAction("undo");
              }
            }}
            onHoverOut={() => {
              setHoveredAction((prev) => (prev === "undo" ? null : prev));
              setPressedAction((prev) => (prev === "undo" ? null : prev));
            }}
            onPress={handleUndo}
            onPressIn={() => {
              if (!isDisabled && canUndo) {
                setPressedAction("undo");
              }
            }}
            onPressOut={() => {
              setPressedAction((prev) => (prev === "undo" ? null : prev));
            }}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              paddingBlock: 5,
              paddingInline: tokens.spacing["2.5"] ?? 10,
              borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
              ...BorderStyleResolver.resolve(tokens, schemeTokens, schemeTokens.borderStrong),
              backgroundColor:
                hoveredAction === "undo" && canUndo
                  ? TonalFillResolver.resolve(schemeTokens)
                  : "transparent",
              opacity: canUndo ? 1 : config.interaction.disabledOpacity,
              cursor: isDisabled || !canUndo ? "not-allowed" : "pointer",
              transform:
                pressedAction === "undo" && canUndo && !reducedMotion ? "scale(0.95)" : undefined,
              transition: reducedMotion
                ? undefined
                : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
            }}
            testId={props.testId !== undefined ? `${props.testId}-undo` : undefined}
            type="button"
          >
            <TextPrimitive
              as="span"
              style={{
                fontSize: tokens.typography.xs.fontSize,
                lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
                fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
                color: schemeTokens.foreground,
                ...UiLabelStyleResolver.resolveButton(config),
              }}
            >
              {messages.undo}
            </TextPrimitive>
          </PressablePrimitive>

          <PressablePrimitive
            ariaLabel="Redo stroke"
            disabled={isDisabled || !canRedo}
            onHoverIn={() => {
              if (!isDisabled && canRedo) {
                setHoveredAction("redo");
              }
            }}
            onHoverOut={() => {
              setHoveredAction((prev) => (prev === "redo" ? null : prev));
              setPressedAction((prev) => (prev === "redo" ? null : prev));
            }}
            onPress={handleRedo}
            onPressIn={() => {
              if (!isDisabled && canRedo) {
                setPressedAction("redo");
              }
            }}
            onPressOut={() => {
              setPressedAction((prev) => (prev === "redo" ? null : prev));
            }}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              paddingBlock: 5,
              paddingInline: tokens.spacing["2.5"] ?? 10,
              borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
              ...BorderStyleResolver.resolve(tokens, schemeTokens, schemeTokens.borderStrong),
              backgroundColor:
                hoveredAction === "redo" && canRedo
                  ? TonalFillResolver.resolve(schemeTokens)
                  : "transparent",
              opacity: canRedo ? 1 : config.interaction.disabledOpacity,
              cursor: isDisabled || !canRedo ? "not-allowed" : "pointer",
              transform:
                pressedAction === "redo" && canRedo && !reducedMotion ? "scale(0.95)" : undefined,
              transition: reducedMotion
                ? undefined
                : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
            }}
            testId={props.testId !== undefined ? `${props.testId}-redo` : undefined}
            type="button"
          >
            <TextPrimitive
              as="span"
              style={{
                fontSize: tokens.typography.xs.fontSize,
                lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
                fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
                color: schemeTokens.foreground,
                ...UiLabelStyleResolver.resolveButton(config),
              }}
            >
              Redo
            </TextPrimitive>
          </PressablePrimitive>

          <PressablePrimitive
            ariaLabel="Clear signature"
            disabled={isDisabled || strokes.length === 0}
            onHoverIn={() => {
              if (!isDisabled && strokes.length > 0) {
                setHoveredAction("clear");
              }
            }}
            onHoverOut={() => {
              setHoveredAction((prev) => (prev === "clear" ? null : prev));
              setPressedAction((prev) => (prev === "clear" ? null : prev));
            }}
            onPress={handleClear}
            onPressIn={() => {
              if (!isDisabled && strokes.length > 0) {
                setPressedAction("clear");
              }
            }}
            onPressOut={() => {
              setPressedAction((prev) => (prev === "clear" ? null : prev));
            }}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              paddingBlock: 5,
              paddingInline: tokens.spacing["2.5"] ?? 10,
              borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
              ...BorderStyleResolver.resolve(tokens, schemeTokens, schemeTokens.borderStrong),
              backgroundColor:
                hoveredAction === "clear" && strokes.length > 0
                  ? TonalFillResolver.resolve(schemeTokens)
                  : "transparent",
              opacity: isDisabled || strokes.length === 0 ? config.interaction.disabledOpacity : 1,
              cursor: isDisabled || strokes.length === 0 ? "not-allowed" : "pointer",
              transform:
                pressedAction === "clear" && strokes.length > 0 && !reducedMotion
                  ? "scale(0.95)"
                  : undefined,
              transition: reducedMotion
                ? undefined
                : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
            }}
            testId={props.testId !== undefined ? `${props.testId}-clear` : undefined}
            type="button"
          >
            <TextPrimitive
              as="span"
              style={{
                fontSize: tokens.typography.xs.fontSize,
                lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
                fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
                color: schemeTokens.foreground,
                ...UiLabelStyleResolver.resolveButton(config),
              }}
            >
              {messages.clear}
            </TextPrimitive>
          </PressablePrimitive>
        </Box>

        <PressablePrimitive
          ariaLabel="Export SVG signature paths"
          disabled={isDisabled || strokes.length === 0}
          onHoverIn={() => {
            if (!isDisabled && strokes.length > 0) {
              setHoveredAction("export");
            }
          }}
          onHoverOut={() => {
            setHoveredAction((prev) => (prev === "export" ? null : prev));
            setPressedAction((prev) => (prev === "export" ? null : prev));
          }}
          onPress={handleExport}
          onPressIn={() => {
            if (!isDisabled && strokes.length > 0) {
              setPressedAction("export");
            }
          }}
          onPressOut={() => {
            setPressedAction((prev) => (prev === "export" ? null : prev));
          }}
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            paddingBlock: 5,
            paddingInline: tokens.spacing["2.5"] ?? 10,
            borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
            ...BorderStyleResolver.resolve(tokens, schemeTokens, schemeTokens.ramps.brand.step7),
            backgroundColor:
              hoveredAction === "export" && strokes.length > 0
                ? TonalFillResolver.resolve(schemeTokens, "medium", "brand")
                : TonalFillResolver.resolve(schemeTokens, "subtle", "brand"),
            opacity: isDisabled || strokes.length === 0 ? config.interaction.disabledOpacity : 1,
            cursor: isDisabled || strokes.length === 0 ? "not-allowed" : "pointer",
            transform:
              pressedAction === "export" && strokes.length > 0 && !reducedMotion
                ? "scale(0.95)"
                : undefined,
            transition: reducedMotion
              ? undefined
              : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
          }}
          testId={props.testId !== undefined ? `${props.testId}-export` : undefined}
          type="button"
        >
          <TextPrimitive
            as="span"
            style={{
              fontSize: tokens.typography.xs.fontSize,
              lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
              whiteSpace: "nowrap",
              fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
              color: schemeTokens.ramps.brand.step11,
              ...UiLabelStyleResolver.resolveButton(config),
            }}
          >
            Export SVG
          </TextPrimitive>
        </PressablePrimitive>
      </Box>
      <MinimumWidth gap={tokens.spacing["2"] ?? 8} width={width} />
    </Box>
  );
}
