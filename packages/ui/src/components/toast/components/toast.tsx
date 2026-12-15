import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { createToastQueueMachine, resolveSwipeCommit } from "@voloux/core";
import { supportsCssMotion, usePresence, useReducedMotion } from "@voloux/motion";
import {
  Box,
  PortalPrimitive,
  PressablePrimitive,
  StructuralIcon,
  TextPrimitive,
} from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { resolveToastPositionStyle } from "../styles/resolve-toast-position-style.js";

import type { ReactElement } from "react";

import type { ToastItem } from "@voloux/core";
import type { PrimitiveStyle, StructuralIconName } from "@voloux/primitives";
import type { SemanticTone } from "@voloux/tokens";

import type { ToastEntry } from "../types/toast-entry.js";
import type { ToastProps } from "../types/toast-props.js";

interface SwipeDragState {
  readonly id: string;
  readonly startX: number;
  readonly startTime: number;
  readonly pointerId: number | undefined;
}

function mapToastToneToSurfaceTone(tone: ToastItem["tone"]): SemanticTone {
  if (tone === "loading") {
    return "info";
  }
  return tone;
}

function resolveToastIcon(tone: ToastItem["tone"]): StructuralIconName {
  if (tone === "success") {
    return "check-circle";
  }
  if (tone === "warning") {
    return "alert-triangle";
  }
  if (tone === "danger") {
    return "alert-circle";
  }
  if (tone === "loading") {
    return "refresh";
  }
  return "info";
}

export function Toast(props: ToastProps): ReactElement | null {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";

  const position = props.position ?? config.defaults.toast.position;
  const maxVisible = props.maxVisible ?? 3;
  const defaultDurationMs = props.defaultDurationMs ?? 4500;

  const [dismissedIds, setDismissedIds] = useState<readonly string[]>([]);
  const [paused, setPaused] = useState(false);
  const [remainingById, setRemainingById] = useState<Readonly<Record<string, number>>>({});
  const [dragOffsets, setDragOffsets] = useState<Readonly<Record<string, number>>>({});
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const remainingMapRef = useRef<Map<string, number>>(new Map());
  const timerStartRef = useRef<Map<string, number>>(new Map());
  const swipeDragRef = useRef<SwipeDragState | null>(null);
  const useGpuCountdown = supportsCssMotion();

  const sourceEntries = useMemo((): readonly ToastEntry[] => {
    if (props.items !== undefined) {
      return props.items;
    }
    if (props.title !== undefined && props.title.length > 0) {
      return [
        {
          id: "toast-single",
          title: props.title,
          description: props.description,
          tone: props.tone ?? "neutral",
          actionLabel: props.actionLabel,
          dismissible: props.dismissible,
        },
      ];
    }
    return [];
  }, [
    props.items,
    props.title,
    props.description,
    props.tone,
    props.actionLabel,
    props.dismissible,
  ]);

  const queueResult = useMemo(() => {
    const machine = createToastQueueMachine({ maxVisible, defaultDurationMs });
    const entryMap = new Map<string, ToastEntry>();
    for (let index = sourceEntries.length - 1; index >= 0; index -= 1) {
      const entry = sourceEntries[index];
      if (entry === undefined || dismissedIds.includes(entry.id)) {
        continue;
      }
      entryMap.set(entry.id, entry);
      machine.enqueue({
        id: entry.id,
        title: entry.title,
        description: entry.description,
        tone: entry.tone ?? "neutral",
        durationMs: entry.durationMs,
      });
    }
    return { visible: machine.getVisibleToasts(), entryMap };
  }, [sourceEntries, dismissedIds, maxVisible, defaultDurationMs]);

  const { onDismiss, onAction } = props;

  const hasVisibleToasts = queueResult.visible.length > 0;
  const presence = usePresence(hasVisibleToasts, { exitDurationMs: 160 });
  const isExiting = presence.phase === "exiting";

  const [lastVisibleSnapshot, setLastVisibleSnapshot] = useState(queueResult);
  if (hasVisibleToasts && lastVisibleSnapshot !== queueResult) {
    setLastVisibleSnapshot(queueResult);
  }
  const activeQueue = hasVisibleToasts ? queueResult : lastVisibleSnapshot;

  const hasAutoDismiss =
    !paused &&
    queueResult.visible.some((item) => Number.isFinite(item.durationMs) && item.durationMs > 0);

  useEffect(() => {
    if (!hasAutoDismiss) {
      return undefined;
    }

    if (useGpuCountdown) {
      const remainingMap = remainingMapRef.current;
      const timerStartMap = timerStartRef.current;
      const timers: Array<ReturnType<typeof setTimeout>> = [];
      const startedAt = Date.now();

      for (const item of queueResult.visible) {
        if (!Number.isFinite(item.durationMs) || item.durationMs <= 0) {
          continue;
        }
        const remaining = remainingMap.get(item.id) ?? item.durationMs;
        remainingMap.set(item.id, remaining);
        timerStartMap.set(item.id, startedAt);

        const timeoutId = setTimeout(() => {
          remainingMap.delete(item.id);
          timerStartMap.delete(item.id);
          setDismissedIds((prev) => (prev.includes(item.id) ? prev : [...prev, item.id]));
          if (onDismiss !== undefined) {
            onDismiss(item.id);
          }
        }, remaining);
        timers.push(timeoutId);
      }

      return (): void => {
        const elapsed = Date.now() - startedAt;
        for (const timeoutId of timers) {
          clearTimeout(timeoutId);
        }
        for (const item of queueResult.visible) {
          const prevRemaining = remainingMap.get(item.id);
          if (prevRemaining !== undefined) {
            remainingMap.set(item.id, Math.max(0, prevRemaining - elapsed));
          }
          timerStartMap.delete(item.id);
        }
      };
    }

    const tickMs = 100;
    const timer = setInterval(() => {
      const expiredIds: string[] = [];
      const nextSnapshot: Record<string, number> = {};

      for (const item of queueResult.visible) {
        if (!Number.isFinite(item.durationMs) || item.durationMs <= 0) {
          continue;
        }
        const currentRemaining = remainingMapRef.current.get(item.id) ?? item.durationMs;
        const nextRemaining = Math.max(0, currentRemaining - tickMs);
        remainingMapRef.current.set(item.id, nextRemaining);
        nextSnapshot[item.id] = nextRemaining;
        if (nextRemaining <= 0) {
          expiredIds.push(item.id);
        }
      }

      if (Object.keys(nextSnapshot).length > 0) {
        setRemainingById((prev) => ({ ...prev, ...nextSnapshot }));
      }

      if (expiredIds.length > 0) {
        for (const id of expiredIds) {
          remainingMapRef.current.delete(id);
        }
        setDismissedIds((prev) => {
          const next = [...prev];
          for (const id of expiredIds) {
            if (!next.includes(id)) {
              next.push(id);
            }
          }
          return next;
        });
        if (onDismiss !== undefined) {
          for (const id of expiredIds) {
            onDismiss(id);
          }
        }
      }
    }, tickMs);
    return (): void => {
      clearInterval(timer);
    };
  }, [hasAutoDismiss, useGpuCountdown, queueResult.visible, onDismiss]);

  const handleDismiss = useCallback(
    (id: string): void => {
      remainingMapRef.current.delete(id);
      setDismissedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
      if (onDismiss !== undefined) {
        onDismiss(id);
      }
    },
    [onDismiss],
  );

  const handlePointerEnter = useCallback((): void => {
    setPaused(true);
  }, []);

  const handlePointerLeave = useCallback((): void => {
    setPaused(false);
  }, []);

  const containerStyle: PrimitiveStyle = useMemo(() => {
    const base = resolveToastPositionStyle(tokens, position, config.layout.zIndex.toast);
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [tokens, position, config.layout.zIndex.toast, props.style]);

  if (!presence.isMounted || activeQueue.visible.length === 0) {
    return null;
  }

  const isTopPosition = position.startsWith("top");
  let toastAnimation: string | undefined;
  if (!reducedMotion) {
    if (isExiting) {
      toastAnimation = isTopPosition
        ? "vx-slide-up-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards"
        : "vx-slide-down-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards";
    } else {
      toastAnimation = isTopPosition
        ? "vx-slide-down var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)"
        : "vx-slide-up var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)";
    }
  }

  const hasAssertive = activeQueue.visible.some(
    (item) => item.tone === "danger" || item.tone === "warning",
  );
  const usePortal =
    props.items !== undefined &&
    props.style?.position !== "relative" &&
    props.style?.position !== "static";

  const toastRegion = (
    <Box
      ariaLabel={props.ariaLabel ?? "Notifications"}
      ariaLive={hasAssertive ? "assertive" : "polite"}
      id={props.id}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      role="region"
      style={containerStyle}
      testId={props.testId}
    >
      {activeQueue.visible.map((item) => {
        const entry = activeQueue.entryMap.get(item.id);
        const surfaceTone = mapToastToneToSurfaceTone(item.tone);
        const isAlert = item.tone === "danger" || item.tone === "warning";
        const actionLabel = entry?.actionLabel ?? props.actionLabel;
        const isDismissible = (entry?.dismissible ?? props.dismissible) !== false;
        const ramp = schemeTokens.ramps[surfaceTone];
        const hasFiniteDuration = Number.isFinite(item.durationMs) && item.durationMs > 0;
        const currentRemaining = remainingById[item.id] ?? item.durationMs;
        const remainingPercent = hasFiniteDuration
          ? Math.max(0, Math.min(100, (currentRemaining / item.durationMs) * 100))
          : 0;
        const dragOffset = dragOffsets[item.id] ?? 0;

        let cardOpacity = 1;
        if (dragOffset !== 0) {
          cardOpacity = Math.max(0.25, 1 - Math.abs(dragOffset) / 200);
        } else if (paused) {
          cardOpacity = 0.98;
        }

        return (
          <Box
            key={item.id}
            onPointerCancel={
              isDismissible
                ? (event) => {
                    const drag = swipeDragRef.current;
                    if (drag?.pointerId !== undefined) {
                      event.currentTarget?.releasePointerCapture?.(drag.pointerId);
                    }
                    swipeDragRef.current = null;
                    setDraggingId((prev) => (prev === item.id ? null : prev));
                    setDragOffsets((prev) => ({ ...prev, [item.id]: 0 }));
                  }
                : undefined
            }
            onPointerDown={
              isDismissible
                ? (event) => {
                    if (event.pointerId !== undefined) {
                      event.currentTarget?.setPointerCapture?.(event.pointerId);
                    }
                    swipeDragRef.current = {
                      id: item.id,
                      startX: event.clientX,
                      startTime: Date.now(),
                      pointerId: event.pointerId,
                    };
                    setDraggingId(item.id);
                  }
                : undefined
            }
            onPointerMove={
              isDismissible
                ? (event) => {
                    const drag = swipeDragRef.current;
                    if (drag === null || drag.id !== item.id) {
                      return;
                    }
                    const deltaX = event.clientX - drag.startX;
                    setDragOffsets((prev) => ({ ...prev, [item.id]: deltaX }));
                  }
                : undefined
            }
            onPointerUp={
              isDismissible
                ? (event) => {
                    const drag = swipeDragRef.current;
                    if (drag === null || drag.id !== item.id) {
                      return;
                    }
                    if (drag.pointerId !== undefined) {
                      event.currentTarget?.releasePointerCapture?.(drag.pointerId);
                    }
                    const deltaX = event.clientX - drag.startX;
                    const elapsedSec = Math.max(0.016, (Date.now() - drag.startTime) / 1000);
                    const velocity = deltaX / elapsedSec;
                    const commit = resolveSwipeCommit({ offset: deltaX, velocity });
                    swipeDragRef.current = null;
                    setDraggingId((prev) => (prev === item.id ? null : prev));
                    setDragOffsets((prev) => ({ ...prev, [item.id]: 0 }));
                    if (commit.committed) {
                      handleDismiss(item.id);
                    }
                  }
                : undefined
            }
            style={{
              width: "100%",
              touchAction: isDismissible ? "pan-y" : undefined,
              transform: dragOffset !== 0 ? `translateX(${String(dragOffset)}px)` : undefined,
              opacity: cardOpacity,
              transition:
                draggingId !== item.id && !reducedMotion
                  ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), opacity var(--vx-motion-duration-base) var(--vx-motion-ease-standard)"
                  : undefined,
              animation: toastAnimation,
            }}
          >
            <SurfaceFrame
              emphasis="soft"
              radius={tokens.radii.md}
              role={isAlert ? "alert" : "status"}
              style={{
                position: "relative",
                overflow: "hidden",
                display: "flex",
                flexDirection: "row",
                alignItems: "flex-start",
                gap: tokens.spacing["3"] ?? 12,
                padding: tokens.spacing["3"] ?? 12,
                minWidth: 280,
                width: "100%",
                boxSizing: "border-box",
              }}
              testID={props.testId !== undefined ? `${props.testId}-item-${item.id}` : undefined}
              tier="overlay"
              tone={surfaceTone}
            >
              <Box
                ariaHidden
                style={{
                  display: "inline-flex",
                  marginTop: 2,
                  color: ramp.step11,
                  animation: (() => {
                    if (reducedMotion) {
                      return undefined;
                    }
                    if (item.tone === "loading") {
                      return "vx-spin 0.85s linear infinite";
                    }
                    if (item.tone === "success") {
                      return "vx-pop var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";
                    }
                    return undefined;
                  })(),
                }}
              >
                <StructuralIcon name={resolveToastIcon(item.tone)} size={18} />
              </Box>
              <Box style={{ display: "flex", flexDirection: "column", gap: 2, flex: 1 }}>
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: config.typography.fontFamily.sans.join(", "),
                    fontSize: tokens.typography.sm.fontSize,
                    lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
                    fontWeight: resolveFontWeight(config.typography.weights.semibold),
                    color: schemeTokens.foreground,
                  }}
                >
                  {item.title}
                </TextPrimitive>
                {item.description !== undefined && item.description.length > 0 ? (
                  <TextPrimitive
                    as="span"
                    style={{
                      fontFamily: config.typography.fontFamily.sans.join(", "),
                      fontSize: tokens.typography.xs.fontSize,
                      lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                      color: schemeTokens.foregroundMuted,
                    }}
                  >
                    {item.description}
                  </TextPrimitive>
                ) : null}
              </Box>
              {actionLabel !== undefined && actionLabel.length > 0 ? (
                <PressablePrimitive
                  onPress={() => {
                    if (entry?.onAction !== undefined) {
                      entry.onAction();
                    } else if (onAction !== undefined) {
                      onAction(item.id);
                    }
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    minHeight: config.geometry.touchTargetMin,
                    paddingInline: 8,
                    paddingBlock: 4,
                    borderWidth: 0,
                    backgroundColor: "transparent",
                    color: ramp.step11,
                    fontSize: tokens.typography.xs.fontSize,
                    fontWeight: resolveFontWeight(config.typography.weights.semibold),
                  }}
                  testId={
                    props.testId !== undefined ? `${props.testId}-action-${item.id}` : undefined
                  }
                  type="button"
                >
                  <TextPrimitive
                    as="span"
                    style={{
                      fontFamily: config.typography.fontFamily.sans.join(", "),
                      fontSize: tokens.typography.xs.fontSize,
                      fontWeight: resolveFontWeight(config.typography.weights.semibold),
                      color: ramp.step11,
                    }}
                  >
                    {actionLabel}
                  </TextPrimitive>
                </PressablePrimitive>
              ) : null}
              {isDismissible ? (
                <PressablePrimitive
                  ariaLabel={`Dismiss ${item.title}`}
                  onPress={() => {
                    handleDismiss(item.id);
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    minWidth: config.geometry.touchTargetMin,
                    minHeight: config.geometry.touchTargetMin,
                    padding: 4,
                    borderWidth: 0,
                    backgroundColor: "transparent",
                    color: schemeTokens.foregroundMuted,
                  }}
                  testId={
                    props.testId !== undefined ? `${props.testId}-dismiss-${item.id}` : undefined
                  }
                  type="button"
                >
                  <StructuralIcon name="close" size={14} />
                </PressablePrimitive>
              ) : null}
              {hasFiniteDuration ? (
                <Box
                  ariaHidden
                  style={{
                    position: "absolute",
                    left: 0,
                    right: 0,
                    bottom: 0,
                    height: 2,
                    backgroundColor: "transparent",
                  }}
                >
                  <Box
                    style={
                      useGpuCountdown
                        ? {
                            height: "100%",
                            width: "100%",
                            transformOrigin: "left center",
                            backgroundColor: ramp.step9,
                            animation: reducedMotion
                              ? undefined
                              : `vx-countdown-x ${String(item.durationMs)}ms linear 0ms 1 normal forwards ${paused ? "paused" : "running"}`,
                          }
                        : {
                            height: "100%",
                            width: `${String(remainingPercent)}%`,
                            backgroundColor: ramp.step9,
                            transition: paused || reducedMotion ? undefined : "width 100ms linear",
                          }
                    }
                    testId={
                      props.testId !== undefined ? `${props.testId}-progress-${item.id}` : undefined
                    }
                  />
                </Box>
              ) : null}
            </SurfaceFrame>
          </Box>
        );
      })}
    </Box>
  );

  if (usePortal) {
    return (
      <PortalPrimitive disabled={props.portalDisabled} visible>
        {toastRegion}
      </PortalPrimitive>
    );
  }

  return toastRegion;
}
