import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { createToastQueueMachine } from "@voloux/ui/core";
import { supportsCssMotion, usePresence, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  PortalPrimitive,
  PressablePrimitive,
  TextPrimitive,
} from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { useSwipeGesture } from "../../../hooks/use-swipe-gesture.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { resolveFocusRingShadow } from "../../../utils/resolve-focus-ring-shadow.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { Spinner } from "../../spinner/index.js";
import { resolveToastPositionStyle } from "../styles/resolve-toast-position-style.js";

import type { ReactElement } from "react";

import type { ToastItem } from "@voloux/ui/core";
import type { BootstrapIconName, PrimitiveStyle } from "@voloux/ui/primitives";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { ToastEntry } from "../types/toast-entry.js";
import type { ToastProps } from "../types/toast-props.js";

interface ToastCardProps {
  readonly item: ToastItem;
  readonly entry: ToastEntry | undefined;
  readonly isTopPosition: boolean;
  readonly isDismissible: boolean;
  readonly actionLabel: string | undefined;
  readonly paused: boolean;
  readonly reducedMotion: boolean;
  readonly isRtl: boolean;
  readonly useGpuCountdown: boolean;
  readonly remainingPercent: number;
  readonly focusRingShadow: string;
  readonly toastAnimation: string | undefined;
  readonly testId: string | undefined;
  readonly onDismiss: (id: string) => void;
  readonly onActionPress: (id: string, entry: ToastEntry | undefined) => void;
  readonly onPauseChange: (holding: boolean) => void;
  readonly onFocusWithinChange: (id: string, focused: boolean) => void;
}

const SINGLE_TOAST_ID = "toast-single";

function mapToastToneToSurfaceTone(tone: ToastItem["tone"]): SemanticTone {
  if (tone === "loading") {
    return "info";
  }
  return tone;
}

function resolveToastIcon(tone: ToastItem["tone"]): BootstrapIconName {
  if (tone === "success") {
    return "check-circle";
  }
  if (tone === "warning") {
    return "exclamation-triangle";
  }
  if (tone === "danger") {
    return "exclamation-circle";
  }
  if (tone === "loading") {
    return "arrow-clockwise";
  }
  return "info-circle";
}

function ToastCard(props: ToastCardProps): ReactElement {
  const {
    item,
    entry,
    isTopPosition,
    isDismissible,
    actionLabel,
    paused,
    reducedMotion,
    isRtl,
    useGpuCountdown,
    remainingPercent,
    focusRingShadow,
    toastAnimation,
    testId,
    onDismiss,
    onActionPress,
    onPauseChange,
    onFocusWithinChange,
  } = props;

  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const [hoveredControl, setHoveredControl] = useState<"action" | "dismiss" | null>(null);
  const [focusedControl, setFocusedControl] = useState<"action" | "dismiss" | null>(null);
  const focusModality = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const surfaceTone = mapToastToneToSurfaceTone(item.tone);
  const isAlert = item.tone === "danger";
  const ramp = schemeTokens.ramps[surfaceTone];
  const hasFiniteDuration = Number.isFinite(item.durationMs) && item.durationMs > 0;
  const hasAction = actionLabel !== undefined && actionLabel.length > 0;

  const horizontalSwipe = useSwipeGesture({
    axis: "horizontal",
    enabled: isDismissible,
    onSwipeCommit: () => {
      onDismiss(item.id);
    },
  });

  const verticalSwipe = useSwipeGesture({
    axis: "vertical",
    enabled: isDismissible,
    allowNegative: isTopPosition,
    allowPositive: !isTopPosition,
    onSwipeCommit: () => {
      onDismiss(item.id);
    },
  });

  const isSwiping = horizontalSwipe.isSwiping || verticalSwipe.isSwiping;
  const offsetX = horizontalSwipe.offsetPx;
  const offsetY = verticalSwipe.offsetPx;
  const dragDistance = Math.max(Math.abs(offsetX), Math.abs(offsetY));

  let cardOpacity = 1;
  if (dragDistance > 0) {
    cardOpacity = Math.max(0.25, 1 - dragDistance / 200);
  } else if (paused) {
    cardOpacity = 0.98;
  }

  return (
    <Box
      onBlur={() => {
        onFocusWithinChange(item.id, false);
      }}
      onFocus={() => {
        onFocusWithinChange(item.id, true);
      }}
      onKeyDown={
        isDismissible
          ? (event) => {
              if (event.key === "Escape") {
                event.stopPropagation();
                onDismiss(item.id);
              }
            }
          : undefined
      }
      onLostPointerCapture={
        isDismissible
          ? (event) => {
              horizontalSwipe.handlers.onLostPointerCapture(event);
              verticalSwipe.handlers.onLostPointerCapture(event);
              onPauseChange(false);
            }
          : undefined
      }
      onPointerCancel={
        isDismissible
          ? (event) => {
              horizontalSwipe.handlers.onPointerCancel(event);
              verticalSwipe.handlers.onPointerCancel(event);
              onPauseChange(false);
            }
          : () => {
              onPauseChange(false);
            }
      }
      onPointerDown={
        isDismissible
          ? (event) => {
              onPauseChange(true);
              horizontalSwipe.handlers.onPointerDown(event);
              verticalSwipe.handlers.onPointerDown(event);
            }
          : () => {
              onPauseChange(true);
            }
      }
      onPointerLeave={() => {
        onPauseChange(false);
      }}
      onPointerMove={
        isDismissible
          ? (event) => {
              horizontalSwipe.handlers.onPointerMove(event);
              verticalSwipe.handlers.onPointerMove(event);
            }
          : undefined
      }
      onPointerUp={
        isDismissible
          ? (event) => {
              horizontalSwipe.handlers.onPointerUp(event);
              verticalSwipe.handlers.onPointerUp(event);
              onPauseChange(false);
            }
          : () => {
              onPauseChange(false);
            }
      }
      style={{
        width: "100%",
        touchAction: isDismissible ? "none" : undefined,
        transform:
          offsetX !== 0 || offsetY !== 0
            ? `translate3d(${String(offsetX)}px, ${String(offsetY)}px, 0)`
            : undefined,
        opacity: cardOpacity,
        transition:
          !isSwiping && !reducedMotion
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
        testID={testId !== undefined ? `${testId}-item-${item.id}` : undefined}
        tier="overlay"
        tone={surfaceTone}
      >
        <Box
          ariaHidden
          style={{
            display: "inline-flex",
            marginTop: 2,
            color: ramp.step11,
            animation:
              !reducedMotion && item.tone === "success"
                ? "vx-pop var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                : undefined,
          }}
        >
          {item.tone === "loading" ? (
            <Spinner size={16} tone={surfaceTone} />
          ) : (
            <Icon name={resolveToastIcon(item.tone)} size={18} />
          )}
        </Box>
        <Box style={{ display: "flex", flexDirection: "column", gap: 2, flex: 1 }}>
          <TextPrimitive
            as="span"
            style={{
              fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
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
                fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                fontSize: tokens.typography.xs.fontSize,
                lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                color: schemeTokens.foregroundMuted,
              }}
            >
              {item.description}
            </TextPrimitive>
          ) : null}
        </Box>
        {hasAction ? (
          <PressablePrimitive
            onBlur={() => {
              setFocusedControl((prev) => (prev === "action" ? null : prev));
            }}
            onFocus={() => {
              setFocusedControl(focusModality.shouldShowFocusRing() ? "action" : null);
            }}
            onHoverIn={() => {
              setHoveredControl("action");
            }}
            onHoverOut={() => {
              setHoveredControl((prev) => (prev === "action" ? null : prev));
            }}
            onPress={() => {
              onActionPress(item.id, entry);
            }}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              height: 28,
              paddingInline: 8,
              paddingBlock: 4,
              borderRadius: tokens.radii.sm,
              borderWidth: 0,
              outlineStyle: "none",
              backgroundColor: hoveredControl === "action" ? ramp.step4 : "transparent",
              boxShadow: focusedControl === "action" ? focusRingShadow : undefined,
              color: ramp.step11,
              fontSize: tokens.typography.xs.fontSize,
              fontWeight: resolveFontWeight(config.typography.weights.semibold),
              transition: !reducedMotion
                ? "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
                : undefined,
            }}
            testId={testId !== undefined ? `${testId}-action-${item.id}` : undefined}
            type="button"
          >
            <TextPrimitive
              as="span"
              style={{
                fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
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
            onBlur={() => {
              setFocusedControl((prev) => (prev === "dismiss" ? null : prev));
            }}
            onFocus={() => {
              setFocusedControl(focusModality.shouldShowFocusRing() ? "dismiss" : null);
            }}
            onHoverIn={() => {
              setHoveredControl("dismiss");
            }}
            onHoverOut={() => {
              setHoveredControl((prev) => (prev === "dismiss" ? null : prev));
            }}
            onPress={() => {
              onDismiss(item.id);
            }}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: 28,
              height: 28,
              marginTop: -2,
              padding: 0,
              borderRadius: tokens.radii.sm,
              borderWidth: 0,
              outlineStyle: "none",
              backgroundColor:
                hoveredControl === "dismiss" || focusedControl === "dismiss"
                  ? schemeTokens.ramps.neutral.step4
                  : "transparent",
              boxShadow: focusedControl === "dismiss" ? focusRingShadow : undefined,
              color: schemeTokens.foregroundMuted,
              transition: !reducedMotion
                ? "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
                : undefined,
            }}
            testId={testId !== undefined ? `${testId}-dismiss-${item.id}` : undefined}
            type="button"
          >
            <Icon name="x-lg" size={14} />
          </PressablePrimitive>
        ) : null}
        {hasFiniteDuration ? (
          <Box
            ariaHidden
            style={{
              position: "absolute",
              insetInline: 0,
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
                      transformOrigin: isRtl ? "right center" : "left center",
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
              testId={testId !== undefined ? `${testId}-progress-${item.id}` : undefined}
            />
          </Box>
        ) : null}
      </SurfaceFrame>
    </Box>
  );
}

export function Toast(props: ToastProps): ReactElement | null {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const isRtl = config.layout.direction === "rtl";
  const tactile = useTactileFeedback();

  const position = props.position ?? config.defaults.toast.position;
  const maxVisible = props.maxVisible ?? 3;
  const defaultDurationMs = props.defaultDurationMs ?? 4500;

  const [dismissedIds, setDismissedIds] = useState<readonly string[]>([]);
  const [pointerHovered, setPointerHovered] = useState(false);
  const [pointerHolding, setPointerHolding] = useState(false);
  const [focusedToastId, setFocusedToastId] = useState<string | null>(null);
  const [remainingById, setRemainingById] = useState<Readonly<Record<string, number>>>({});
  const focusRingShadow = resolveFocusRingShadow(config.interaction.focusRing, schemeTokens);

  const remainingMapRef = useRef<Map<string, number>>(new Map());
  const useGpuCountdown = supportsCssMotion();

  const sourceEntries = useMemo((): readonly ToastEntry[] => {
    if (props.items !== undefined) {
      return props.items;
    }
    if (props.title !== undefined && props.title.length > 0) {
      return [
        {
          id: SINGLE_TOAST_ID,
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

  // A dismissed id is only remembered while its entry is still supplied. Once the consumer
  // removes the entry, forget it so a later toast that reuses the id is shown again.
  if (dismissedIds.some((id) => !sourceEntries.some((entry) => entry.id === id))) {
    const isSupplied = (id: string): boolean => sourceEntries.some((entry) => entry.id === id);
    setDismissedIds((prev) => prev.filter(isSupplied));
    setRemainingById((prev) =>
      Object.fromEntries(Object.entries(prev).filter(([id]) => isSupplied(id))),
    );
  }

  // Single-toast mode reuses one id, so new content must clear an earlier dismissal.
  const singleSignature =
    props.items === undefined
      ? `${props.title ?? ""}\u0000${props.description ?? ""}\u0000${props.tone ?? ""}`
      : null;
  const [lastSingleSignature, setLastSingleSignature] = useState(singleSignature);
  if (singleSignature !== lastSingleSignature) {
    setLastSingleSignature(singleSignature);
    setDismissedIds((prev) =>
      prev.includes(SINGLE_TOAST_ID) ? prev.filter((id) => id !== SINGLE_TOAST_ID) : prev,
    );
  }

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

  // The region (or the focused toast) can be removed while hovered, held or focused, in which
  // case no leave/up/blur event ever arrives. Derive focus from the toasts that still exist and
  // drop pointer pause state once nothing is visible, otherwise later toasts never auto-dismiss.
  if (!hasVisibleToasts && (pointerHovered || pointerHolding)) {
    setPointerHovered(false);
    setPointerHolding(false);
  }
  const regionFocused =
    focusedToastId !== null && queueResult.visible.some((item) => item.id === focusedToastId);
  const paused = pointerHovered || pointerHolding || regionFocused;

  const hasAutoDismiss =
    !paused &&
    queueResult.visible.some((item) => Number.isFinite(item.durationMs) && item.durationMs > 0);

  useEffect(() => {
    if (!hasAutoDismiss) {
      return undefined;
    }

    if (useGpuCountdown) {
      const remainingMap = remainingMapRef.current;
      const timers: Array<ReturnType<typeof setTimeout>> = [];
      const startedAt = Date.now();

      for (const item of queueResult.visible) {
        if (!Number.isFinite(item.durationMs) || item.durationMs <= 0) {
          continue;
        }
        const remaining = remainingMap.get(item.id) ?? item.durationMs;
        remainingMap.set(item.id, remaining);

        const timeoutId = setTimeout(() => {
          remainingMap.delete(item.id);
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
        }
      };
    }

    // Subtract real elapsed time (not a fixed tick) and account for the partial tick on cleanup,
    // so re-running this effect faster than the tick interval cannot stall the countdown.
    const tickMs = 100;
    let lastTickAt = Date.now();
    for (const item of queueResult.visible) {
      if (
        Number.isFinite(item.durationMs) &&
        item.durationMs > 0 &&
        !remainingMapRef.current.has(item.id)
      ) {
        remainingMapRef.current.set(item.id, item.durationMs);
      }
    }
    const consumeElapsed = (): {
      readonly expiredIds: readonly string[];
      readonly nextSnapshot: Readonly<Record<string, number>>;
    } => {
      const now = Date.now();
      const elapsedMs = Math.max(0, now - lastTickAt);
      lastTickAt = now;
      const expiredIds: string[] = [];
      const nextSnapshot: Record<string, number> = {};

      for (const item of queueResult.visible) {
        if (!Number.isFinite(item.durationMs) || item.durationMs <= 0) {
          continue;
        }
        const currentRemaining = remainingMapRef.current.get(item.id);
        if (currentRemaining === undefined) {
          continue;
        }
        const nextRemaining = Math.max(0, currentRemaining - elapsedMs);
        remainingMapRef.current.set(item.id, nextRemaining);
        nextSnapshot[item.id] = nextRemaining;
        if (nextRemaining <= 0) {
          expiredIds.push(item.id);
        }
      }
      return { expiredIds, nextSnapshot };
    };

    const timer = setInterval(() => {
      const { expiredIds, nextSnapshot } = consumeElapsed();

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
      consumeElapsed();
    };
  }, [hasAutoDismiss, useGpuCountdown, queueResult.visible, onDismiss]);

  const handleDismiss = useCallback(
    (id: string): void => {
      tactile.trigger("impactLight");
      remainingMapRef.current.delete(id);
      setDismissedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
      if (onDismiss !== undefined) {
        onDismiss(id);
      }
    },
    [onDismiss, tactile],
  );

  const handleActionPress = useCallback(
    (id: string, entry: ToastEntry | undefined): void => {
      tactile.trigger("selection");
      if (entry?.onAction !== undefined) {
        entry.onAction();
      } else if (onAction !== undefined) {
        onAction(id);
      }
    },
    [onAction, tactile],
  );

  const handlePointerEnter = useCallback((): void => {
    setPointerHovered(true);
  }, []);

  const handlePointerLeave = useCallback((): void => {
    setPointerHovered(false);
  }, []);

  const handleFocusWithinChange = useCallback((id: string, focused: boolean): void => {
    setFocusedToastId((prev) => {
      if (focused) {
        return id;
      }
      return prev === id ? null : prev;
    });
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

  const hasAssertive = activeQueue.visible.some((item) => item.tone === "danger");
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
        const actionLabel = entry?.actionLabel ?? props.actionLabel;
        const isDismissible = (entry?.dismissible ?? props.dismissible) !== false;
        const hasFiniteDuration = Number.isFinite(item.durationMs) && item.durationMs > 0;
        const currentRemaining = remainingById[item.id] ?? item.durationMs;
        const remainingPercent = hasFiniteDuration
          ? Math.max(0, Math.min(100, (currentRemaining / item.durationMs) * 100))
          : 0;

        return (
          <ToastCard
            actionLabel={actionLabel}
            entry={entry}
            focusRingShadow={focusRingShadow}
            isDismissible={isDismissible}
            isRtl={isRtl}
            isTopPosition={isTopPosition}
            item={item}
            key={item.id}
            onActionPress={handleActionPress}
            onDismiss={handleDismiss}
            onFocusWithinChange={handleFocusWithinChange}
            onPauseChange={setPointerHolding}
            paused={paused}
            reducedMotion={reducedMotion}
            remainingPercent={remainingPercent}
            testId={props.testId}
            toastAnimation={toastAnimation}
            useGpuCountdown={useGpuCountdown}
          />
        );
      })}
    </Box>
  );

  if (usePortal) {
    return (
      <PortalPrimitive disabled={props.portalDisabled} layer={config.layout.zIndex.toast} visible>
        {toastRegion}
      </PortalPrimitive>
    );
  }

  return toastRegion;
}
