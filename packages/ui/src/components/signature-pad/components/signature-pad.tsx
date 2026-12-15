import { useCallback, useContext, useMemo, useRef, useState } from "react";

import { createUndoRedoHistory, smoothBezierStroke } from "@voloux/core";
import { useReducedMotion } from "@voloux/motion";
import { Box, PressablePrimitive, TextPrimitive, VectorCanvas } from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { useShakeOnInvalid } from "../../../hooks/use-shake-on-invalid.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { FormFieldContext } from "../../form-field/context/form-field-context.js";
import { computeStrokeWidth } from "../utils/compute-stroke-width.js";

import type { ReactElement } from "react";

import type { CartesianPoint, UndoRedoHistory } from "@voloux/core";
import type { PrimitiveStyle } from "@voloux/primitives";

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

  const [strokes, setStrokes] = useState<readonly SignatureStroke[]>([]);
  const [canUndo, setCanUndo] = useState(false);
  const [activePoints, setActivePoints] = useState<readonly CartesianPoint[]>([]);
  const [drawing, setDrawing] = useState(false);
  const [hoveredAction, setHoveredAction] = useState<"undo" | "clear" | "export" | null>(null);
  const [pressedAction, setPressedAction] = useState<"undo" | "clear" | "export" | null>(null);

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
        const rawX = ((event.clientX - rect.left) / rect.width) * width;
        const rawY = ((event.clientY - rect.top) / rect.height) * height;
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
      if (event.pointerId !== undefined) {
        event.currentTarget?.setPointerCapture?.(event.pointerId);
      }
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
      setActivePoints((prev) => [...prev, point]);
    },
    [drawing, isDisabled, resolvePointFromEvent],
  );

  const finalizeStroke = useCallback(
    (event?: CanvasPointerEvent): void => {
      if (event?.pointerId !== undefined) {
        event.currentTarget?.releasePointerCapture?.(event.pointerId);
      }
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
      const strokeWidth = computeStrokeWidth(activePoints, elapsed, minStrokeWidth, maxStrokeWidth);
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
    props.onChange?.(previous.map((item) => item.d));
  }, [getHistory, isDisabled, props]);

  const handleClear = useCallback((): void => {
    if (isDisabled || strokes.length === 0) {
      return;
    }
    const history = getHistory();
    history.push([]);
    setStrokes([]);
    setCanUndo(history.canUndo());
    setActivePoints([]);
    props.onChange?.([]);
  }, [getHistory, isDisabled, props, strokes.length]);

  const handleExport = useCallback((): void => {
    if (isDisabled) {
      return;
    }
    props.onExport?.(strokes.map((item) => item.d));
  }, [isDisabled, props, strokes]);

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
      commands.push({
        d: activePath,
        stroke: strokeColor,
        strokeWidth: (minStrokeWidth + maxStrokeWidth) / 2,
        strokeLinecap: "round",
        strokeLinejoin: "round",
      });
    }

    return commands;
  }, [
    activePath,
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
      fontFamily: config.typography.fontFamily.sans.join(", "),
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [config.typography.fontFamily.sans, props.style, width]);

  let canvasBorderColor = schemeTokens.ramps.neutral.step6;
  if (isInvalid) {
    canvasBorderColor = schemeTokens.ramps.danger.step8;
  } else if (drawing && !isDisabled) {
    canvasBorderColor = schemeTokens.ramps.brand.step8;
  }

  let canvasSurfaceState: "disabled" | "invalid" | "rest" = "rest";
  if (isDisabled) {
    canvasSurfaceState = "disabled";
  } else if (isInvalid) {
    canvasSurfaceState = "invalid";
  }

  return (
    <Box id={props.id} style={rootStyle} testId={props.testId}>
      <SurfaceFrame
        emphasis="soft"
        radius={tokens.radii.md}
        state={canvasSurfaceState}
        style={{
          overflow: "hidden",
          borderWidth: 1,
          borderStyle: "solid",
          borderColor: canvasBorderColor,
          boxShadow:
            drawing && !isDisabled ? `0 0 0 3px ${schemeTokens.ramps.brand.step4}` : undefined,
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
          onPointerCancel={finalizeStroke}
          onPointerDown={handlePointerDown}
          onPointerLeave={finalizeStroke}
          onPointerMove={handlePointerMove}
          onPointerUp={finalizeStroke}
          role="application"
          style={{
            width,
            height,
            userSelect: "none",
            touchAction: "none",
            cursor: isDisabled ? "not-allowed" : "pointer",
          }}
          testId={props.testId !== undefined ? `${props.testId}-canvas` : undefined}
        >
          <VectorCanvas
            ariaLabel="Signature strokes"
            height={height}
            paths={vectorPaths}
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
          ariaLabel="Export signature paths"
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
