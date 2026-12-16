import { useCallback, useContext, useMemo, useRef, useState } from "react";

import { createUndoRedoHistory, smoothBezierStroke } from "@voloux/ui/core";
import { useReducedMotion } from "@voloux/ui/motion";
import { Box, PressablePrimitive, TextPrimitive, VectorCanvas } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useShakeOnInvalid } from "../../../hooks/use-shake-on-invalid.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { safeReleasePointerCapture } from "../../../utils/safe-release-pointer-capture.js";
import { safeSetPointerCapture } from "../../../utils/safe-set-pointer-capture.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { FormFieldContext } from "../../form-field/context/form-field-context.js";
import { resolveInputRadius } from "../../text-field/styles/resolve-input-radius.js";
import { computeStrokeWidth } from "../utils/compute-stroke-width.js";

import type { ReactElement } from "react";

import type { CartesianPoint, UndoRedoHistory } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { SignaturePadProps } from "../types/signature-pad-props.js";
import type { SignatureStroke } from "../types/signature-stroke.js";

interface CanvasPointerEvent {
  readonly clientX: number;
  readonly clientY: number;
  readonly pointerId?: number | undefined;
  readonly currentTarget?:
    | {
        readonly getBoundingClientRect?: () => {
          readonly left: number;
          readonly top: number;
          readonly width: number;
          readonly height: number;
        };
        readonly setPointerCapture?: (pointerId: number) => void;
        readonly releasePointerCapture?: (pointerId: number) => void;
      }
    | undefined;
}

interface SignatureVectorPath {
  readonly d: string;
  readonly stroke: string;
  readonly strokeWidth: number;
  readonly strokeLinecap: "round";
  readonly strokeLinejoin: "round";
  readonly opacity?: number | undefined;
}

export function SignaturePad(props: SignaturePadProps): ReactElement {
  const config = useVolouxConfig();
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
  const shakeAnimation = useShakeOnInvalid(isInvalid, reducedMotion, config.motion.durationScale);
  const strokeColor = props.strokeColor ?? schemeTokens.ramps.neutral.step12;

  const historyRef = useRef<UndoRedoHistory<readonly SignatureStroke[]> | null>(null);

  const getHistory = useCallback((): UndoRedoHistory<readonly SignatureStroke[]> => {
    historyRef.current ??= createUndoRedoHistory<readonly SignatureStroke[]>({ initial: [] });
    return historyRef.current;
  }, []);

  const strokeCounterRef = useRef(0);
  const startTimeRef = useRef(0);
  const originRef = useRef<CartesianPoint | null>(null);
  const pressureSamplesRef = useRef<number[]>([]);
  const tactile = useTactileFeedback();

  const [strokes, setStrokes] = useState<readonly SignatureStroke[]>([]);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [activePoints, setActivePoints] = useState<readonly CartesianPoint[]>([]);
  const [activePressure, setActivePressure] = useState<number | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [hoveredAction, setHoveredAction] = useState<"undo" | "redo" | "clear" | "export" | null>(
    null,
  );
  const [pressedAction, setPressedAction] = useState<"undo" | "redo" | "clear" | "export" | null>(
    null,
  );

  const clampPoint = useCallback(
    (clientX: number, clientY: number): CartesianPoint => {
      const origin = originRef.current;
      const rawX = origin !== null ? clientX - origin.x + width / 2 : clientX;
      const rawY = origin !== null ? clientY - origin.y + height / 2 : clientY;
      return { x: Math.max(0, Math.min(width, rawX)), y: Math.max(0, Math.min(height, rawY)) };
    },
    [height, width],
  );

  const resolvePointFromEvent = useCallback(
    (event: CanvasPointerEvent): CartesianPoint => {
      const rect = event.currentTarget?.getBoundingClientRect?.();
      if (rect !== undefined && rect.width > 0 && rect.height > 0) {
        // The SVG fills this box and its viewBox is fitted uniformly and centred
        // (default preserveAspectRatio), so a pad squeezed below `width` scales both
        // axes by the same factor. Scaling X and Y independently drew the stroke away
        // from the pointer on narrow screens.
        const scale = Math.min(rect.width / width, rect.height / height);
        const insetX = (rect.width - width * scale) / 2;
        const insetY = (rect.height - height * scale) / 2;
        const rawX = (event.clientX - rect.left - insetX) / scale;
        const rawY = (event.clientY - rect.top - insetY) / scale;
        return { x: Math.max(0, Math.min(width, rawX)), y: Math.max(0, Math.min(height, rawY)) };
      }
      return clampPoint(event.clientX, event.clientY);
    },
    [clampPoint, height, width],
  );

  const handlePointerDown = useCallback(
    (event: CanvasPointerEvent): void => {
      if (isDisabled) {
        return;
      }
      startTimeRef.current = Date.now();
      safeSetPointerCapture(event.currentTarget, event.pointerId);
      const rect = event.currentTarget?.getBoundingClientRect?.();
      if (rect === undefined || rect.width <= 0 || rect.height <= 0) {
        const hasDirectCoords =
          event.clientX >= 0 &&
          event.clientX <= width &&
          event.clientY >= 0 &&
          event.clientY <= height;
        originRef.current = hasDirectCoords ? null : { x: event.clientX, y: event.clientY };
      } else {
        originRef.current = null;
      }
      const point = resolvePointFromEvent(event);
      pressureSamplesRef.current = [];
      const pressure =
        "pressure" in event &&
        typeof event.pressure === "number" &&
        event.pressure > 0 &&
        event.pressure <= 1
          ? event.pressure
          : null;
      const isPen = "pointerType" in event && event.pointerType === "pen";
      if (pressure !== null && (isPen || pressure !== 0.5)) {
        pressureSamplesRef.current.push(pressure);
        setActivePressure(pressure);
      } else {
        setActivePressure(null);
      }
      setDrawing(true);
      setActivePoints([point]);
    },
    [height, isDisabled, resolvePointFromEvent, width],
  );

  const handlePointerMove = useCallback(
    (event: CanvasPointerEvent): void => {
      if (!drawing || isDisabled) {
        return;
      }
      const point = resolvePointFromEvent(event);
      const pressure =
        "pressure" in event &&
        typeof event.pressure === "number" &&
        event.pressure > 0 &&
        event.pressure <= 1
          ? event.pressure
          : null;
      const isPen = "pointerType" in event && event.pointerType === "pen";
      if (pressure !== null && (isPen || pressure !== 0.5)) {
        pressureSamplesRef.current.push(pressure);
        setActivePressure(pressure);
      }
      setActivePoints((prev) => [...prev, point]);
    },
    [drawing, isDisabled, resolvePointFromEvent],
  );

  const finalizeStroke = useCallback(
    (event?: CanvasPointerEvent): void => {
      safeReleasePointerCapture(event?.currentTarget, event?.pointerId);
      if (!drawing) {
        return;
      }
      setDrawing(false);
      if (activePoints.length === 0) {
        setActivePoints([]);
        return;
      }

      const d = smoothBezierStroke(activePoints);
      if (d.length === 0) {
        setActivePoints([]);
        return;
      }

      const elapsed = Date.now() - startTimeRef.current;
      const baseStrokeWidth = computeStrokeWidth(
        activePoints,
        elapsed,
        minStrokeWidth,
        maxStrokeWidth,
      );
      let strokeWidth = baseStrokeWidth;
      if (pressureSamplesRef.current.length > 0) {
        const sum = pressureSamplesRef.current.reduce((acc, value) => acc + value, 0);
        const avgPressure = sum / pressureSamplesRef.current.length;
        const pressureWidth = minStrokeWidth + (maxStrokeWidth - minStrokeWidth) * avgPressure;
        strokeWidth = Math.max(
          minStrokeWidth,
          Math.min(maxStrokeWidth, Number(((baseStrokeWidth + pressureWidth) / 2).toFixed(2))),
        );
      }
      pressureSamplesRef.current = [];
      setActivePressure(null);
      strokeCounterRef.current += 1;

      const nextStroke: SignatureStroke = {
        id: `sig-stroke-${String(strokeCounterRef.current)}`,
        d,
        strokeWidth,
      };
      const nextStrokes = [...strokes, nextStroke];
      const history = getHistory();
      history.push(nextStrokes);
      setStrokes(nextStrokes);
      setCanUndo(history.canUndo());
      setCanRedo(history.canRedo());
      setActivePoints([]);
      props.onChange?.(nextStrokes.map((item) => item.d));
    },
    [activePoints, drawing, getHistory, maxStrokeWidth, minStrokeWidth, props, strokes],
  );

  const handleUndo = useCallback((): void => {
    const history = getHistory();
    if (isDisabled || !history.canUndo()) {
      return;
    }
    const previous = history.undo();
    setStrokes(previous);
    setCanUndo(history.canUndo());
    setCanRedo(history.canRedo());
    tactile.trigger("selection");
    props.onChange?.(previous.map((item) => item.d));
  }, [getHistory, isDisabled, props, tactile]);

  const handleRedo = useCallback((): void => {
    const history = getHistory();
    if (isDisabled || !history.canRedo()) {
      return;
    }
    const restored = history.redo();
    setStrokes(restored);
    setCanUndo(history.canUndo());
    setCanRedo(history.canRedo());
    tactile.trigger("selection");
    props.onChange?.(restored.map((item) => item.d));
  }, [getHistory, isDisabled, props, tactile]);

  const handleClear = useCallback((): void => {
    if (isDisabled || strokes.length === 0) {
      return;
    }
    const history = getHistory();
    history.push([]);
    setStrokes([]);
    setCanUndo(history.canUndo());
    setCanRedo(history.canRedo());
    setActivePoints([]);
    tactile.trigger("impactLight");
    props.onChange?.([]);
  }, [getHistory, isDisabled, props, strokes.length, tactile]);

  const handleExport = useCallback((): void => {
    if (isDisabled) {
      return;
    }
    tactile.trigger("success");
    props.onExport?.(strokes.map((item) => item.d));
  }, [isDisabled, props, strokes, tactile]);

  const handleRootKeyDown = useCallback(
    (event: {
      readonly key: string;
      readonly metaKey: boolean;
      readonly ctrlKey: boolean;
      readonly shiftKey: boolean;
      readonly preventDefault: () => void;
    }): void => {
      if (isDisabled) {
        return;
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
        return;
      }
      if (event.ctrlKey && event.key.toLowerCase() === "y") {
        event.preventDefault();
        handleRedo();
      }
    },
    [handleRedo, handleUndo, isDisabled],
  );

  const activePath = useMemo(() => {
    if (activePoints.length === 0) {
      return "";
    }
    return smoothBezierStroke(activePoints);
  }, [activePoints]);

  const baselineY = Math.round(height * 0.78);

  const vectorPaths = useMemo((): readonly SignatureVectorPath[] => {
    const commands: SignatureVectorPath[] = [];

    if (showBaseline) {
      commands.push({
        d: `M 20 ${String(baselineY)} L ${String(width - 20)} ${String(baselineY)}`,
        stroke: drawing ? schemeTokens.ramps.brand.step9 : schemeTokens.ramps.neutral.step6,
        strokeWidth: drawing ? 1.5 : 1,
        strokeLinecap: "round",
        strokeLinejoin: "round",
        opacity: drawing ? 0.95 : 0.7,
      });
    }

    for (const stroke of strokes) {
      commands.push({
        d: stroke.d,
        stroke: strokeColor,
        strokeWidth: stroke.strokeWidth,
        strokeLinecap: "round",
        strokeLinejoin: "round",
      });
    }

    if (activePath.length > 0) {
      const liveStrokeWidth =
        activePressure !== null
          ? minStrokeWidth + (maxStrokeWidth - minStrokeWidth) * activePressure
          : (minStrokeWidth + maxStrokeWidth) / 2;
      commands.push({
        d: activePath,
        stroke: strokeColor,
        strokeWidth: liveStrokeWidth,
        strokeLinecap: "round",
        strokeLinejoin: "round",
      });
    }

    return commands;
  }, [
    activePath,
    activePressure,
    baselineY,
    drawing,
    maxStrokeWidth,
    minStrokeWidth,
    schemeTokens.ramps.brand.step9,
    schemeTokens.ramps.neutral.step6,
    showBaseline,
    strokeColor,
    strokes,
    width,
  ]);

  const rootStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "inline-flex",
      flexDirection: "column",
      gap: 8,
      width,
      maxWidth: "100%",
      boxSizing: "border-box",
      fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [config.typography.fontFamily, config.typography.roles.ui, props.style, width]);

  const isActiveDrawing = drawing && !isDisabled;

  let canvasSurfaceState: "disabled" | "focus" | "invalid" | "rest" = "rest";
  if (isDisabled) {
    canvasSurfaceState = "disabled";
  } else if (isActiveDrawing) {
    canvasSurfaceState = "focus";
  } else if (isInvalid) {
    canvasSurfaceState = "invalid";
  }

  return (
    <Box
      id={props.id}
      onKeyDown={handleRootKeyDown}
      style={rootStyle}
      tabIndex={isDisabled ? undefined : 0}
      testId={props.testId}
    >
      <SurfaceFrame
        emphasis={config.defaults.input.emphasis}
        focused={isActiveDrawing}
        invalid={isInvalid}
        radius={resolveInputRadius(tokens, config.defaults.input.shape, true)}
        state={canvasSurfaceState}
        style={{
          overflow: "hidden",
          transition: reducedMotion
            ? undefined
            : "border-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), box-shadow var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
          animation: shakeAnimation,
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
                  color: schemeTokens.foregroundMuted,
                  opacity: 0.6,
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
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
        }}
      >
        <Box style={{ display: "flex", flexDirection: "row", gap: 6 }}>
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
              paddingBlock: 5,
              paddingInline: 10,
              borderRadius: tokens.radii.sm,
              borderWidth: 1,
              borderStyle: "solid",
              borderColor: schemeTokens.ramps.neutral.step6,
              backgroundColor:
                hoveredAction === "undo" && canUndo
                  ? schemeTokens.ramps.neutral.step3
                  : "transparent",
              opacity: canUndo ? 1 : 0.45,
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
                fontWeight: resolveFontWeight(config.typography.weights.medium),
                color: schemeTokens.ramps.neutral.step12,
              }}
            >
              Undo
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
              paddingBlock: 5,
              paddingInline: 10,
              borderRadius: tokens.radii.sm,
              borderWidth: 1,
              borderStyle: "solid",
              borderColor: schemeTokens.ramps.neutral.step6,
              backgroundColor:
                hoveredAction === "redo" && canRedo
                  ? schemeTokens.ramps.neutral.step3
                  : "transparent",
              opacity: canRedo ? 1 : 0.45,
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
                fontWeight: resolveFontWeight(config.typography.weights.medium),
                color: schemeTokens.ramps.neutral.step12,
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
              paddingBlock: 5,
              paddingInline: 10,
              borderRadius: tokens.radii.sm,
              borderWidth: 1,
              borderStyle: "solid",
              borderColor: schemeTokens.ramps.neutral.step6,
              backgroundColor:
                hoveredAction === "clear" && strokes.length > 0
                  ? schemeTokens.ramps.neutral.step3
                  : "transparent",
              opacity: strokes.length > 0 ? 1 : 0.45,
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
                fontWeight: resolveFontWeight(config.typography.weights.medium),
                color: schemeTokens.ramps.neutral.step12,
              }}
            >
              Clear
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
            paddingBlock: 5,
            paddingInline: 10,
            borderRadius: tokens.radii.sm,
            borderWidth: 1,
            borderStyle: "solid",
            borderColor: schemeTokens.ramps.brand.step7,
            backgroundColor:
              hoveredAction === "export" && strokes.length > 0
                ? schemeTokens.ramps.brand.step4
                : schemeTokens.ramps.brand.step3,
            opacity: strokes.length > 0 ? 1 : 0.45,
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
              fontWeight: resolveFontWeight(config.typography.weights.semibold),
              color: schemeTokens.ramps.brand.step11,
            }}
          >
            Export SVG
          </TextPrimitive>
        </PressablePrimitive>
      </Box>
    </Box>
  );
}
