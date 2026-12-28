import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { usePresence, useReducedMotion, useSupportsCssMotion } from "@voloux/ui/motion";
import { Box, PortalPrimitive, SafeAreaPrimitive } from "@voloux/ui/primitives";
import {
  useColorScheme,
  useLiveAnnouncer,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";

import { useFocusRecovery } from "../../../hooks/use-focus-recovery/index.js";
import { useKeyboardShortcut } from "../../../hooks/use-keyboard-shortcut/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import {
  ComponentTokenOverrideResolver,
  DomInteractionController,
  SurfaceEffectsResolver,
} from "../../../shared/index.js";
import { ToastController } from "../controllers/toast_controller.js";
import { ToastPositionStyleResolver } from "../styles/toast_position_style_resolver.js";
import { ToastCard } from "./ToastCard.js";

import type { ReactElement } from "react";

import type { ToastQueueState } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ToastEntry } from "../types/toast_entry.js";
import type { ToastProps } from "../types/toast_props.js";

export function Toast(props: ToastProps): ReactElement | null {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { direction } = useVolouxContext();
  const { messages } = useVolouxMessages();
  const { announce } = useLiveAnnouncer();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const isRtl = direction === "rtl";
  const tactile = useTactileFeedback();

  const position = props.position ?? config.defaults.toast.position;
  const isStacked = props.stacked ?? config.defaults.toast.stacked;
  const regionHotkey = props.hotkey ?? config.defaults.toast.hotkey;
  const maxVisible = props.maxVisible ?? 3;
  const defaultDurationMs = props.defaultDurationMs ?? 4500;
  const regionRef = useRef<unknown>(null);
  useFocusRecovery(regionRef);
  // What the toasts say that have been read out and are still waiting or shown.
  const contentByIdRef = useRef<Map<string, string>>(new Map());

  const [dismissedIds, setDismissedIds] = useState<readonly string[]>([]);
  const [pointerHovered, setPointerHovered] = useState(false);
  const [pointerHolding, setPointerHolding] = useState(false);
  const [focusedToastId, setFocusedToastId] = useState<string | null>(null);
  const [remainingById, setRemainingById] = useState<Readonly<Record<string, number>>>({});
  const focusRingShadow = SurfaceEffectsResolver.resolveFocusRingShadow(
    config.interaction.focusRing,
    schemeTokens,
  );

  const remainingMapRef = useRef<Map<string, number>>(new Map());
  const useGpuCountdown = useSupportsCssMotion();

  const sourceEntries = useMemo((): readonly ToastEntry[] => {
    if (props.items !== undefined) {
      return props.items;
    }
    if (props.title !== undefined && props.title.length > 0) {
      return [
        {
          id: ToastController.SINGLE_TOAST_ID,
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
      prev.includes(ToastController.SINGLE_TOAST_ID)
        ? prev.filter((id) => id !== ToastController.SINGLE_TOAST_ID)
        : prev,
    );
  }

  const queueResult = useMemo(
    () =>
      ToastController.buildVisibleQueue(sourceEntries, dismissedIds, maxVisible, defaultDurationMs),
    [sourceEntries, dismissedIds, maxVisible, defaultDurationMs],
  );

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

  useMvcController<ToastQueueState, ToastController>(
    () => new ToastController({ maxVisible, defaultDurationMs }),
    (instance) => {
      instance.syncPaused(paused);
    },
  );

  useEffect(() => {
    const contentById = contentByIdRef.current;
    for (const id of contentById.keys()) {
      // A toast that is only behind newer ones stays known.
      if (dismissedIds.includes(id) || !sourceEntries.some((entry) => entry.id === id)) {
        contentById.delete(id);
        remainingMapRef.current.delete(id);
      }
    }
    for (const item of queueResult.visible) {
      const content = ToastController.describeContent(item);
      if (!contentById.has(item.id)) {
        const text =
          item.description !== undefined && item.description.length > 0
            ? `${item.title}. ${item.description}`
            : item.title;
        announce(text, item.tone === "danger" ? "assertive" : "polite");
      }
      if (contentById.get(item.id) !== content) {
        contentById.set(item.id, content);
        // A new text has its full time, however long the last one was shown.
        remainingMapRef.current.delete(item.id);
      }
    }
  }, [announce, dismissedIds, queueResult.visible, sourceEntries]);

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

  useKeyboardShortcut({
    combo: regionHotkey,
    enabled: hasVisibleToasts && regionHotkey.length > 0,
    allowInEditable: true,
    handler: () => {
      const regionNode = regionRef.current;
      if (typeof regionNode === "object" && regionNode !== null) {
        const queryFn: unknown = Reflect.get(regionNode, "querySelector");
        if (typeof queryFn === "function") {
          const firstFocusable: unknown = Reflect.apply(queryFn, regionNode, [
            'button, [href], [tabindex]:not([tabindex="-1"])',
          ]);
          if (firstFocusable !== null && firstFocusable !== undefined) {
            DomInteractionController.focusDomElement(firstFocusable);
            return;
          }
        }
        DomInteractionController.focusDomElement(regionNode);
      }
    },
  });

  // The last toast stays for a moment while it leaves. Its buttons must not answer again then.
  const handleDismiss = useCallback(
    (id: string): void => {
      if (!hasVisibleToasts) {
        return;
      }
      tactile.trigger("impactLight");
      remainingMapRef.current.delete(id);
      setDismissedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
      if (onDismiss !== undefined) {
        onDismiss(id);
      }
    },
    [hasVisibleToasts, onDismiss, tactile],
  );

  const handleActionPress = useCallback(
    (id: string, entry: ToastEntry | undefined): void => {
      if (!hasVisibleToasts) {
        return;
      }
      tactile.trigger("selection");
      if (entry?.onAction !== undefined) {
        entry.onAction();
      } else if (onAction !== undefined) {
        onAction(id);
      }
    },
    [hasVisibleToasts, onAction, tactile],
  );

  const handleUndoPress = useCallback(
    (id: string, entry: ToastEntry | undefined): void => {
      if (!hasVisibleToasts) {
        return;
      }
      tactile.trigger("selection");
      entry?.onUndo?.();
      handleDismiss(id);
    },
    [handleDismiss, hasVisibleToasts, tactile],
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

  const isInline = props.style?.position === "relative" || props.style?.position === "static";
  const containerStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      ...ToastPositionStyleResolver.resolve({
        tokens,
        position,
        zIndex: config.layout.zIndex.toast,
        isInline,
      }),
      borderRadius: ComponentTokenOverrideResolver.parseRadiusToken(
        config.defaults.tokens.toastRadius,
        tokens.radii.md,
      ),
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [
    tokens,
    position,
    config.layout.zIndex.toast,
    config.defaults.tokens.toastRadius,
    isInline,
    props.style,
  ]);

  if (!presence.isMounted || activeQueue.visible.length === 0) {
    return null;
  }

  const isTopPosition = position.startsWith("top");
  let safeAreaEdges: ReadonlyArray<"top" | "bottom"> = [];
  if (!isInline && config.layout.safeArea !== "none") {
    safeAreaEdges = isTopPosition ? ["top"] : ["bottom"];
  }
  // The cards follow the arrangement of the region, also when `style` changes it.
  const { display, flexDirection, alignItems, gap } = containerStyle;
  const listStyle: PrimitiveStyle = {
    display,
    flexDirection,
    alignItems,
    gap,
    // The region is as wide as its longest toast. On React Native, where text could not grow in
    // such a box, it is as wide as the window allows.
    minWidth: isInline ? undefined : "100%",
    maxWidth: "100%",
  };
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
  const usePortal = props.items !== undefined && !isInline;

  const toastRegion = (
    <Box
      ariaLabel={props.ariaLabel ?? messages.notificationsRegion}
      ariaLive={hasAssertive ? "assertive" : "polite"}
      dataAttributes={{
        "data-stacked": isStacked && !paused ? "true" : undefined,
        "data-expanded": isStacked && paused ? "true" : undefined,
      }}
      id={props.id}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      ref={regionRef}
      role="region"
      style={containerStyle}
      tabIndex={-1}
      testId={props.testId}
    >
      <SafeAreaPrimitive edges={safeAreaEdges} style={listStyle}>
        {activeQueue.visible.map((item, idx) => {
          const entry = activeQueue.entryMap.get(item.id);
          const actionLabel = entry?.actionLabel ?? props.actionLabel;
          const undoLabel =
            entry?.onUndo !== undefined ? (entry.undoLabel ?? messages.undo) : undefined;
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
              onUndoPress={handleUndoPress}
              paused={paused}
              reducedMotion={reducedMotion}
              remainingPercent={remainingPercent}
              stackIndex={idx}
              stacked={isStacked}
              testId={props.testId}
              toastAnimation={toastAnimation}
              undoLabel={undoLabel}
              useGpuCountdown={useGpuCountdown}
            />
          );
        })}
      </SafeAreaPrimitive>
    </Box>
  );

  if (usePortal) {
    return (
      <PortalPrimitive
        disabled={props.portalDisabled}
        layer={config.layout.zIndex.toast}
        passThrough
        visible
      >
        {toastRegion}
      </PortalPrimitive>
    );
  }

  return toastRegion;
}
