import { Fragment, useCallback, useEffect, useId, useMemo, useRef, useState } from "react";

import { usePresence, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  FocusScopePrimitive,
  PortalPrimitive,
  PressablePrimitive,
  Icon,
  TextInputPrimitive,
  TextPrimitive,
} from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";

import { useBodyScrollLock } from "../../../hooks/use-body-scroll-lock.js";
import { useStaggerDelay } from "../../../hooks/use-stagger-delay.js";
import { useSwipeGesture } from "../../../hooks/use-swipe-gesture.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { focusDomElement } from "../../../utils/focus-dom-element.js";
import { resolveBackdropBlurStyle } from "../../../utils/resolve-backdrop-blur-style.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { Highlight } from "../../highlight/index.js";
import { Kbd } from "../../kbd/index.js";
import { orderCommandItems } from "../utils/order-command-items.js";

import type { ReactElement, ReactNode } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { CommandPaletteItem } from "../types/command-palette-item.js";
import type { CommandPaletteProps } from "../types/command-palette-props.js";
import type { OrderedCommandItem } from "../types/ordered-command-item.js";

interface PaletteKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
}

const MODIFIER_GLYPHS = new Set(["⌘", "⌃", "⌥", "⇧"]);

function parseShortcutKeys(shortcut: string): readonly string[] {
  const trimmed = shortcut.trim();
  if (trimmed.length === 0) {
    return [];
  }
  if (trimmed.includes("+")) {
    return trimmed
      .split("+")
      .map((part) => part.trim())
      .filter((part) => part.length > 0);
  }
  const keys: string[] = [];
  let index = 0;
  while (index < trimmed.length) {
    const ch = trimmed[index];
    if (ch !== undefined && MODIFIER_GLYPHS.has(ch)) {
      keys.push(ch);
      index += 1;
    } else {
      break;
    }
  }
  if (keys.length > 0) {
    const rest = trimmed.slice(index).trim();
    if (rest.length > 0) {
      keys.push(rest);
    }
    return keys;
  }
  return [trimmed];
}

function scrollNodeIntoView(node: unknown): void {
  if (typeof node === "object" && node !== null && "scrollIntoView" in node) {
    const candidate = node.scrollIntoView;
    if (typeof candidate === "function") {
      candidate.call(node, { block: "nearest" });
    }
  }
}

function findNextEnabledIndex(
  items: readonly OrderedCommandItem[],
  startIndex: number,
  direction: 1 | -1,
): number {
  const count = items.length;
  if (count === 0) {
    return -1;
  }
  for (let offset = 1; offset <= count; offset += 1) {
    const candidate = (startIndex + direction * offset + count) % count;
    const entry = items[candidate];
    if (entry !== undefined && entry.item.disabled !== true) {
      return candidate;
    }
  }
  return startIndex;
}

function findBoundaryEnabledIndex(items: readonly OrderedCommandItem[], fromEnd: boolean): number {
  if (items.length === 0) {
    return -1;
  }
  if (!fromEnd) {
    for (let i = 0; i < items.length; i += 1) {
      const entry = items[i];
      if (entry !== undefined && entry.item.disabled !== true) {
        return i;
      }
    }
    return 0;
  }
  for (let i = items.length - 1; i >= 0; i -= 1) {
    const entry = items[i];
    if (entry !== undefined && entry.item.disabled !== true) {
      return i;
    }
  }
  return items.length - 1;
}

function findPagedEnabledIndex(
  items: readonly OrderedCommandItem[],
  startIndex: number,
  step: number,
): number {
  if (items.length === 0) {
    return -1;
  }
  const target = Math.max(0, Math.min(items.length - 1, startIndex + step));
  const dir: 1 | -1 = step >= 0 ? 1 : -1;
  for (let i = target; i >= 0 && i < items.length; i += dir) {
    const entry = items[i];
    if (entry !== undefined && entry.item.disabled !== true) {
      return i;
    }
  }
  return findBoundaryEnabledIndex(items, step >= 0);
}

interface StaggeredPaletteRowProps {
  readonly index: number;
  readonly reducedMotion: boolean;
  readonly durationScale: number;
  readonly children: ReactNode;
}

function StaggeredPaletteRow(props: StaggeredPaletteRowProps): ReactElement {
  const staggerDelay = useStaggerDelay(props.index, {
    stepMs: 24,
    maxMs: 180,
    durationScale: props.durationScale,
    reducedMotion: props.reducedMotion,
  });

  return (
    <Box
      style={{
        animation: props.reducedMotion
          ? undefined
          : "vx-fade-in var(--vx-motion-duration-fast) var(--vx-motion-ease-enter)",
        animationDelay: staggerDelay,
        animationFillMode: staggerDelay !== undefined ? "both" : undefined,
      }}
    >
      {props.children}
    </Box>
  );
}

export function CommandPalette(props: CommandPaletteProps): ReactElement | null {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { reducedTransparency } = useVolouxContext();
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";
  const schemeTokens = tokens[scheme];
  const tactile = useTactileFeedback();

  const prevOpenRef = useRef(props.open);
  useEffect(() => {
    if (!prevOpenRef.current && props.open) {
      tactile.trigger("impactLight");
    }
    prevOpenRef.current = props.open;
  }, [props.open, tactile]);

  useBodyScrollLock(props.open);

  const generatedId = useId();
  const rootId = props.id ?? `voloux-command-palette-${generatedId}`;
  const listboxId = `${rootId}-listbox`;
  const pointerDownInsidePanelRef = useRef(false);
  const optionRefs = useRef<Map<string, unknown>>(new Map());
  const inputRef = useRef<unknown>(null);

  const [query, setQuery] = useState("");
  const [pageStack, setPageStack] = useState<readonly CommandPaletteItem[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [closeHovered, setCloseHovered] = useState(false);

  const presence = usePresence(props.open, { exitDurationMs: 140 });
  const isExiting = presence.phase === "exiting";

  const [navSlide, setNavSlide] = useState<{
    readonly prevDepth: number;
    readonly direction: "push" | "pop" | "none";
  }>({ prevDepth: pageStack.length, direction: "none" });

  // A parent that closes the palette by flipping `open` never runs handleClose, so start every
  // open from the root page with an empty query.
  const [wasOpen, setWasOpen] = useState(props.open);
  if (wasOpen !== props.open) {
    setWasOpen(props.open);
    if (props.open) {
      setQuery("");
      setPageStack([]);
      setActiveIndex(0);
      setNavSlide({ prevDepth: 0, direction: "none" });
    }
  }

  let pageDirection = navSlide.direction;
  if (navSlide.prevDepth !== pageStack.length) {
    if (pageStack.length > navSlide.prevDepth) {
      pageDirection = "push";
    } else if (pageStack.length < navSlide.prevDepth) {
      pageDirection = "pop";
    } else {
      pageDirection = "none";
    }
    setNavSlide({ prevDepth: pageStack.length, direction: pageDirection });
  }

  const { onOpenChange, onSelect } = props;

  const activeParent = pageStack.at(-1);
  const currentSourceItems = activeParent?.children ?? props.items;

  const filteredItems = useMemo(
    () =>
      orderCommandItems(
        currentSourceItems,
        query,
        pageStack.length === 0 ? props.recentIds : undefined,
      ),
    [currentSourceItems, query, pageStack.length, props.recentIds],
  );

  const recentSet = useMemo(() => new Set(props.recentIds ?? []), [props.recentIds]);

  const clampedActiveIndex =
    filteredItems.length > 0 ? Math.min(activeIndex, filteredItems.length - 1) : -1;

  const activeEntry = clampedActiveIndex >= 0 ? filteredItems[clampedActiveIndex] : undefined;
  const activeItemId = activeEntry?.item.id;

  const activeOptionId = useMemo(
    () => (activeItemId !== undefined ? `${rootId}-item-${activeItemId}` : undefined),
    [activeItemId, rootId],
  );

  useEffect(() => {
    if (!props.open || activeItemId === undefined) {
      return;
    }
    scrollNodeIntoView(optionRefs.current.get(activeItemId));
  }, [props.open, activeItemId]);

  const handleClose = useCallback((): void => {
    tactile.trigger("impactLight");
    setQuery("");
    setPageStack([]);
    setActiveIndex(0);
    if (onOpenChange !== undefined) {
      onOpenChange(false);
    }
  }, [onOpenChange, tactile]);

  const handlePopPage = useCallback((): void => {
    tactile.trigger("impactLight");
    setPageStack((prev) => (prev.length > 0 ? prev.slice(0, -1) : prev));
    setActiveIndex(0);
    focusDomElement(inputRef.current);
  }, [tactile]);

  const activateItem = useCallback(
    (item: CommandPaletteItem): void => {
      if (item.disabled === true) {
        return;
      }
      if (item.children !== undefined && item.children.length > 0) {
        tactile.trigger("selection");
        setPageStack((prev) => [...prev, item]);
        setQuery("");
        setActiveIndex(0);
        focusDomElement(inputRef.current);
        return;
      }
      tactile.trigger("selection");
      if (onSelect !== undefined) {
        onSelect(item);
      }
      handleClose();
    },
    [tactile, onSelect, handleClose],
  );

  const handleChangeText = useCallback((nextText: string): void => {
    setQuery(nextText);
    setActiveIndex(0);
  }, []);

  const handleKeyDown = useCallback(
    (event: PaletteKeyEvent): void => {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        if (filteredItems.length > 0) {
          setActiveIndex((prev) => findNextEnabledIndex(filteredItems, prev, 1));
          tactile.trigger("selection");
        }
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        if (filteredItems.length > 0) {
          setActiveIndex((prev) => findNextEnabledIndex(filteredItems, prev, -1));
          tactile.trigger("selection");
        }
        return;
      }
      if (event.key === "Home") {
        event.preventDefault();
        if (filteredItems.length > 0) {
          setActiveIndex(findBoundaryEnabledIndex(filteredItems, false));
          tactile.trigger("selection");
        }
        return;
      }
      if (event.key === "End") {
        event.preventDefault();
        if (filteredItems.length > 0) {
          setActiveIndex(findBoundaryEnabledIndex(filteredItems, true));
          tactile.trigger("selection");
        }
        return;
      }
      if (event.key === "PageDown") {
        event.preventDefault();
        if (filteredItems.length > 0) {
          setActiveIndex((prev) => findPagedEnabledIndex(filteredItems, prev, 5));
          tactile.trigger("selection");
        }
        return;
      }
      if (event.key === "PageUp") {
        event.preventDefault();
        if (filteredItems.length > 0) {
          setActiveIndex((prev) => findPagedEnabledIndex(filteredItems, prev, -5));
          tactile.trigger("selection");
        }
        return;
      }
      if (event.key === "Enter") {
        if (clampedActiveIndex >= 0) {
          const entry = filteredItems[clampedActiveIndex];
          if (entry !== undefined) {
            event.preventDefault();
            activateItem(entry.item);
          }
        }
        return;
      }
      if (event.key === "Backspace" && query.length === 0 && pageStack.length > 0) {
        event.preventDefault();
        handlePopPage();
      }
    },
    [
      filteredItems,
      clampedActiveIndex,
      activateItem,
      query.length,
      pageStack.length,
      handlePopPage,
      tactile,
    ],
  );

  const swipe = useSwipeGesture({
    axis: "vertical",
    allowPositive: true,
    allowNegative: false,
    onSwipeCommit: () => {
      handleClose();
    },
  });

  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const isRtl = config.layout.direction === "rtl";

  const handleScrimPointerDown = useCallback((): void => {
    pointerDownInsidePanelRef.current = false;
  }, []);

  const handleScrimClick = useCallback((): void => {
    if (pointerDownInsidePanelRef.current) {
      pointerDownInsidePanelRef.current = false;
      return;
    }
    handleClose();
  }, [handleClose]);

  const handleDialogPointerDown = useCallback(
    (event: {
      readonly clientX: number;
      readonly clientY: number;
      readonly pointerId?: number | undefined;
      readonly currentTarget?: unknown;
      readonly stopPropagation: () => void;
    }): void => {
      pointerDownInsidePanelRef.current = true;
      event.stopPropagation();
      swipe.handlers.onPointerDown({
        pointerId: event.pointerId ?? 0,
        clientX: event.clientX,
        clientY: event.clientY,
        currentTarget: event.currentTarget,
      });
    },
    [swipe.handlers],
  );

  const handleDialogPointerMove = useCallback(
    (event: {
      readonly clientX: number;
      readonly clientY: number;
      readonly pointerId?: number | undefined;
      readonly currentTarget?: unknown;
    }): void => {
      swipe.handlers.onPointerMove({
        pointerId: event.pointerId ?? 0,
        clientX: event.clientX,
        clientY: event.clientY,
        currentTarget: event.currentTarget,
      });
    },
    [swipe.handlers],
  );

  const handleDialogPointerUp = useCallback(
    (event: {
      readonly clientX: number;
      readonly clientY: number;
      readonly pointerId?: number | undefined;
      readonly currentTarget?: unknown;
    }): void => {
      swipe.handlers.onPointerUp({
        pointerId: event.pointerId ?? 0,
        clientX: event.clientX,
        clientY: event.clientY,
        currentTarget: event.currentTarget,
      });
    },
    [swipe.handlers],
  );

  const handleDialogPointerCancel = useCallback(
    (event: {
      readonly clientX: number;
      readonly clientY: number;
      readonly pointerId?: number | undefined;
      readonly currentTarget?: unknown;
    }): void => {
      swipe.handlers.onPointerCancel({
        pointerId: event.pointerId ?? 0,
        clientX: event.clientX,
        clientY: event.clientY,
        currentTarget: event.currentTarget,
      });
    },
    [swipe.handlers],
  );

  const handleDialogClick = useCallback((event: { readonly stopPropagation: () => void }): void => {
    pointerDownInsidePanelRef.current = false;
    event.stopPropagation();
  }, []);

  const backdropBlurStyle = useMemo(
    () =>
      resolveBackdropBlurStyle({
        scrim: schemeTokens.scrim,
        backdropBlur: config.defaults.sheet.backdropBlur,
        reducedTransparency,
      }),
    [schemeTokens.scrim, config.defaults.sheet.backdropBlur, reducedTransparency],
  );

  const dialogStyle: PrimitiveStyle = useMemo(() => {
    let dialogAnimation: string | undefined;
    if (!isMotionReduced) {
      dialogAnimation = isExiting
        ? "vx-scale-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards"
        : "vx-scale-in var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)";
    }
    const base: PrimitiveStyle = {
      width: "100%",
      maxWidth: 560,
      display: "flex",
      flexDirection: "column",
      overflow: "hidden",
      fontFamily,
      animation: dialogAnimation,
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [fontFamily, isMotionReduced, isExiting, props.style]);

  if (!presence.isMounted) {
    return null;
  }

  let scrimAnimation: string | undefined;
  if (!isMotionReduced) {
    scrimAnimation = isExiting
      ? "vx-fade-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards"
      : "vx-fade-in var(--vx-motion-duration-base) var(--vx-motion-ease-enter)";
  }

  let pageAnimation: string | undefined;
  if (!isMotionReduced) {
    if (pageDirection === "push") {
      pageAnimation =
        "vx-slide-left var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)";
    } else if (pageDirection === "pop") {
      pageAnimation =
        "vx-slide-right var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)";
    }
  }

  return (
    <PortalPrimitive
      disabled={props.portalDisabled}
      layer={config.layout.zIndex.modal}
      onRequestClose={handleClose}
      visible={presence.isMounted}
    >
      <Box
        style={{
          position: "fixed",
          inset: 0,
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "center",
          paddingTop: 72,
          paddingInline: tokens.spacing["4"] ?? 16,
          zIndex: config.layout.zIndex.modal,
          boxSizing: "border-box",
        }}
        testId={props.testId !== undefined ? `${props.testId}-overlay` : undefined}
      >
        <Box
          ariaHidden
          onClick={handleScrimClick}
          onPointerDown={handleScrimPointerDown}
          style={{ position: "fixed", inset: 0, ...backdropBlurStyle, animation: scrimAnimation }}
          testId={props.testId !== undefined ? `${props.testId}-scrim` : undefined}
        />

        <FocusScopePrimitive
          autoFocus
          onEscapeKeyDown={handleClose}
          restoreFocus
          style={{ position: "relative", width: "100%", maxWidth: 560, zIndex: 1 }}
          trapped={props.open}
        >
          <Box
            ariaLabel={props.ariaLabel ?? "Command palette"}
            ariaModal
            id={rootId}
            onClick={handleDialogClick}
            onLostPointerCapture={handleDialogPointerCancel}
            onPointerCancel={handleDialogPointerCancel}
            onPointerDown={handleDialogPointerDown}
            onPointerMove={handleDialogPointerMove}
            onPointerUp={handleDialogPointerUp}
            ref={props.ref}
            role="dialog"
            style={{
              ...dialogStyle,
              transform:
                swipe.offsetPx !== 0 ? `translate3d(0, ${String(swipe.offsetPx)}px, 0)` : undefined,
              transition:
                swipe.isSwiping || isMotionReduced
                  ? "none"
                  : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
            }}
            testId={props.testId}
          >
            <SurfaceFrame
              emphasis="soft"
              radius={tokens.radii.lg}
              style={{ display: "flex", flexDirection: "column", overflow: "hidden" }}
              tier="floating"
              tone="neutral"
            >
              <Box
                style={{
                  display: "flex",
                  flexDirection: "row",
                  alignItems: "center",
                  gap: tokens.spacing["2"] ?? 8,
                  paddingInline: tokens.spacing["3.5"] ?? 14,
                  paddingBlock: tokens.spacing["2.5"] ?? 10,
                  borderWidth: 0,
                  borderBottomWidth: 1,
                  borderStyle: "solid",
                  borderBottomColor: schemeTokens.borderSubtle,
                }}
              >
                <Icon color={schemeTokens.foregroundMuted} name="search" size={16} />

                {activeParent !== undefined ? (
                  <PressablePrimitive
                    ariaLabel={`Back from ${activeParent.label}`}
                    onPress={handlePopPage}
                    style={{
                      display: "inline-flex",
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 4,
                      paddingInline: 8,
                      paddingBlock: 2,
                      borderRadius: tokens.radii.sm,
                      borderWidth: 0,
                      backgroundColor: schemeTokens.ramps.neutral.step3,
                      color: schemeTokens.foreground,
                    }}
                    testId={props.testId !== undefined ? `${props.testId}-back` : undefined}
                    type="button"
                  >
                    <Icon name={isRtl ? "chevron-right" : "chevron-left"} size={12} />
                    <TextPrimitive
                      as="span"
                      style={{
                        fontFamily,
                        fontSize: tokens.typography.xs.fontSize,
                        fontWeight: resolveFontWeight(config.typography.weights.medium),
                      }}
                    >
                      {activeParent.label}
                    </TextPrimitive>
                  </PressablePrimitive>
                ) : null}

                <TextInputPrimitive
                  ariaActiveDescendant={activeOptionId}
                  ariaControls={listboxId}
                  ariaExpanded
                  ariaLabel={props.ariaLabel ?? "Search commands"}
                  onChangeText={handleChangeText}
                  onKeyDown={handleKeyDown}
                  placeholder={props.placeholder ?? "Type a command or search..."}
                  ref={inputRef}
                  role="combobox"
                  style={{
                    flex: 1,
                    minWidth: 0,
                    borderWidth: 0,
                    outline: "none",
                    backgroundColor: "transparent",
                    color: schemeTokens.foreground,
                    fontFamily,
                    fontSize: tokens.typography.sm.fontSize,
                    lineHeight: `${tokens.typography.sm.lineHeight}px`,
                    paddingBlock: 4,
                  }}
                  testId={props.testId !== undefined ? `${props.testId}-input` : undefined}
                  value={query}
                />

                <PressablePrimitive
                  ariaLabel="Close command palette"
                  onHoverIn={() => {
                    setCloseHovered(true);
                  }}
                  onHoverOut={() => {
                    setCloseHovered(false);
                  }}
                  onPress={handleClose}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: 32,
                    height: 32,
                    flexShrink: 0,
                    padding: 0,
                    borderRadius: tokens.radii.sm,
                    borderWidth: 0,
                    backgroundColor: closeHovered
                      ? schemeTokens.ramps.neutral.step3
                      : "transparent",
                    color: closeHovered ? schemeTokens.foreground : schemeTokens.foregroundMuted,
                    transition: !isMotionReduced
                      ? "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
                      : undefined,
                  }}
                  testId={props.testId !== undefined ? `${props.testId}-close` : undefined}
                  type="button"
                >
                  <Icon name="x-lg" size={14} />
                </PressablePrimitive>
              </Box>

              <Box
                ariaLabel="Command results"
                id={listboxId}
                key={activeParent?.id ?? "root"}
                role="listbox"
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 2,
                  padding: tokens.spacing["1.5"] ?? 6,
                  maxHeight: 320,
                  overflowY: "auto",
                  animation: pageAnimation,
                }}
                testId={props.testId !== undefined ? `${props.testId}-listbox` : undefined}
              >
                {filteredItems.length === 0 ? (
                  <Box
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: tokens.spacing["2"] ?? 8,
                      paddingBlock: 24,
                      paddingInline: 12,
                      textAlign: "center",
                    }}
                    testId={props.testId !== undefined ? `${props.testId}-empty` : undefined}
                  >
                    <Icon color={schemeTokens.foregroundMuted} name="search" size={20} />
                    <TextPrimitive
                      as="span"
                      style={{
                        fontFamily,
                        fontSize: tokens.typography.sm.fontSize,
                        color: schemeTokens.foregroundMuted,
                      }}
                    >
                      {(() => {
                        if (props.emptyMessage !== undefined) {
                          return props.emptyMessage;
                        }
                        if (query.trim().length > 0) {
                          return `No commands match '${query.trim()}'`;
                        }
                        return "No matching commands";
                      })()}
                    </TextPrimitive>
                    {query.trim().length > 0 ? (
                      <PressablePrimitive
                        onPress={() => {
                          setQuery("");
                          setActiveIndex(0);
                          focusDomElement(inputRef.current);
                        }}
                        style={{
                          display: "inline-flex",
                          padding: 0,
                          borderWidth: 0,
                          backgroundColor: "transparent",
                        }}
                        testId={
                          props.testId !== undefined ? `${props.testId}-clear-search` : undefined
                        }
                        type="button"
                      >
                        <SurfaceFrame
                          as="span"
                          emphasis={config.defaults.button.emphasis}
                          radius={tokens.radii.sm}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            paddingInline: tokens.spacing["3"] ?? 12,
                            paddingBlock: tokens.spacing["1.5"] ?? 6,
                          }}
                          tier="base"
                          tone="neutral"
                        >
                          <TextPrimitive
                            as="span"
                            style={{
                              fontFamily,
                              fontSize: tokens.typography.xs.fontSize,
                              fontWeight: resolveFontWeight(config.typography.weights.medium),
                            }}
                          >
                            Clear search
                          </TextPrimitive>
                        </SurfaceFrame>
                      </PressablePrimitive>
                    ) : null}
                  </Box>
                ) : (
                  filteredItems.map((entry, itemIndex) => {
                    const { item } = entry;
                    const trimmedQuery = query.trim();
                    const isActive = itemIndex === clampedActiveIndex;
                    const isRecent =
                      trimmedQuery.length === 0 && pageStack.length === 0 && recentSet.has(item.id);
                    const hasSubpage = item.children !== undefined && item.children.length > 0;
                    const previousEntry = itemIndex > 0 ? filteredItems[itemIndex - 1] : undefined;
                    const showGroupHeader =
                      item.group !== undefined &&
                      item.group.length > 0 &&
                      item.group !== previousEntry?.item.group;
                    const shortcutKeys =
                      item.shortcut !== undefined ? parseShortcutKeys(item.shortcut) : [];

                    return (
                      <Fragment key={item.id}>
                        {showGroupHeader ? (
                          <Box
                            role="presentation"
                            style={{
                              paddingInline: tokens.spacing["2.5"] ?? 10,
                              paddingTop: itemIndex > 0 ? (tokens.spacing["2"] ?? 8) : 4,
                              paddingBottom: 2,
                            }}
                            testId={
                              props.testId !== undefined
                                ? `${props.testId}-group-${item.group}`
                                : undefined
                            }
                          >
                            <TextPrimitive
                              as="span"
                              style={{
                                fontFamily,
                                fontSize: tokens.typography.xs.fontSize,
                                fontWeight: resolveFontWeight(config.typography.weights.semibold),
                                color: schemeTokens.foregroundMuted,
                                textTransform: "uppercase",
                                letterSpacing: "0.04em",
                              }}
                            >
                              {item.group}
                            </TextPrimitive>
                          </Box>
                        ) : null}
                        <StaggeredPaletteRow
                          durationScale={config.motion.durationScale}
                          index={itemIndex}
                          reducedMotion={isMotionReduced}
                        >
                          <PressablePrimitive
                            ariaLabel={item.label}
                            ariaSelected={isActive}
                            disabled={item.disabled === true}
                            id={`${rootId}-item-${item.id}`}
                            onHoverIn={() => {
                              if (item.disabled !== true) {
                                setActiveIndex(itemIndex);
                              }
                            }}
                            onPress={() => {
                              activateItem(item);
                            }}
                            ref={(node) => {
                              if (node !== null) {
                                optionRefs.current.set(item.id, node);
                              } else {
                                optionRefs.current.delete(item.id);
                              }
                            }}
                            role="option"
                            style={{
                              display: "flex",
                              flexDirection: "row",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: tokens.spacing["2.5"] ?? 10,
                              width: "100%",
                              paddingInline: tokens.spacing["2.5"] ?? 10,
                              paddingBlock: tokens.spacing["2"] ?? 8,
                              borderRadius: tokens.radii.sm,
                              borderWidth: 0,
                              backgroundColor: isActive
                                ? schemeTokens.ramps.brand.step3
                                : "transparent",
                              color: schemeTokens.foreground,
                              opacity: item.disabled === true ? 0.5 : 1,
                              textAlign: "start",
                              transition: !isMotionReduced
                                ? "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
                                : undefined,
                            }}
                            testId={
                              props.testId !== undefined
                                ? `${props.testId}-item-${item.id}`
                                : undefined
                            }
                            type="button"
                          >
                            <TextPrimitive
                              as="span"
                              style={{
                                display: "flex",
                                flexDirection: "row",
                                alignItems: "center",
                                gap: tokens.spacing["2.5"] ?? 10,
                                minWidth: 0,
                                flex: 1,
                              }}
                            >
                              {item.icon !== undefined ? (
                                <TextPrimitive
                                  as="span"
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    flexShrink: 0,
                                  }}
                                >
                                  {item.icon}
                                </TextPrimitive>
                              ) : null}
                              <TextPrimitive
                                as="span"
                                style={{
                                  display: "flex",
                                  flexDirection: "column",
                                  gap: 2,
                                  minWidth: 0,
                                }}
                              >
                                {trimmedQuery.length > 0 && entry.labelQueries.length > 0 ? (
                                  <Highlight
                                    queries={entry.labelQueries}
                                    style={{
                                      fontFamily,
                                      fontSize: tokens.typography.sm.fontSize,
                                      fontWeight: resolveFontWeight(
                                        config.typography.weights.medium,
                                      ),
                                      color: schemeTokens.foreground,
                                    }}
                                    testId={
                                      props.testId !== undefined
                                        ? `${props.testId}-highlight-label-${item.id}`
                                        : undefined
                                    }
                                    text={item.label}
                                    tone="brand"
                                  />
                                ) : (
                                  <TextPrimitive
                                    as="span"
                                    style={{
                                      fontFamily,
                                      fontSize: tokens.typography.sm.fontSize,
                                      fontWeight: resolveFontWeight(
                                        config.typography.weights.medium,
                                      ),
                                      color: schemeTokens.foreground,
                                    }}
                                  >
                                    {item.label}
                                  </TextPrimitive>
                                )}
                                {item.description !== undefined &&
                                trimmedQuery.length > 0 &&
                                entry.descriptionQueries.length > 0 ? (
                                  <Highlight
                                    queries={entry.descriptionQueries}
                                    style={{
                                      fontFamily,
                                      fontSize: tokens.typography.xs.fontSize,
                                      color: schemeTokens.foregroundMuted,
                                    }}
                                    testId={
                                      props.testId !== undefined
                                        ? `${props.testId}-highlight-desc-${item.id}`
                                        : undefined
                                    }
                                    text={item.description}
                                    tone="brand"
                                  />
                                ) : null}
                                {item.description !== undefined &&
                                (trimmedQuery.length === 0 ||
                                  entry.descriptionQueries.length === 0) ? (
                                  <TextPrimitive
                                    as="span"
                                    style={{
                                      fontFamily,
                                      fontSize: tokens.typography.xs.fontSize,
                                      color: schemeTokens.foregroundMuted,
                                    }}
                                  >
                                    {item.description}
                                  </TextPrimitive>
                                ) : null}
                              </TextPrimitive>
                            </TextPrimitive>

                            <TextPrimitive
                              as="span"
                              style={{
                                display: "inline-flex",
                                flexDirection: "row",
                                alignItems: "center",
                                gap: tokens.spacing["2"] ?? 8,
                                flexShrink: 0,
                              }}
                            >
                              {isRecent ? (
                                <TextPrimitive
                                  as="span"
                                  style={{
                                    fontFamily,
                                    fontSize: tokens.typography.xs.fontSize,
                                    color: schemeTokens.foregroundMuted,
                                  }}
                                >
                                  Recent
                                </TextPrimitive>
                              ) : null}
                              {shortcutKeys.length > 0 ? (
                                <Kbd
                                  keys={shortcutKeys}
                                  size="xs"
                                  testId={
                                    props.testId !== undefined
                                      ? `${props.testId}-shortcut-${item.id}`
                                      : undefined
                                  }
                                />
                              ) : null}
                              {hasSubpage ? (
                                <Icon
                                  color={schemeTokens.foregroundMuted}
                                  name={isRtl ? "chevron-left" : "chevron-right"}
                                  size={14}
                                />
                              ) : null}
                            </TextPrimitive>
                          </PressablePrimitive>
                        </StaggeredPaletteRow>
                      </Fragment>
                    );
                  })
                )}
              </Box>

              <Box
                style={{
                  display: "flex",
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: tokens.spacing["3"] ?? 12,
                  paddingInline: tokens.spacing["3.5"] ?? 14,
                  paddingBlock: tokens.spacing["2"] ?? 8,
                  borderWidth: 0,
                  backgroundColor: "transparent",
                }}
                testId={props.testId !== undefined ? `${props.testId}-footer` : undefined}
              >
                <Box
                  style={{
                    display: "inline-flex",
                    flexDirection: "row",
                    alignItems: "center",
                    gap: tokens.spacing["1.5"] ?? 6,
                  }}
                >
                  <Kbd keys={["↑", "↓"]} size="xs" />
                  <TextPrimitive
                    as="span"
                    style={{
                      fontFamily,
                      fontSize: tokens.typography.xs.fontSize,
                      color: schemeTokens.foregroundMuted,
                    }}
                  >
                    Navigate
                  </TextPrimitive>
                </Box>
                <Box
                  style={{
                    display: "inline-flex",
                    flexDirection: "row",
                    alignItems: "center",
                    gap: tokens.spacing["1.5"] ?? 6,
                  }}
                >
                  <Kbd keys={["↵"]} size="xs" />
                  <TextPrimitive
                    as="span"
                    style={{
                      fontFamily,
                      fontSize: tokens.typography.xs.fontSize,
                      color: schemeTokens.foregroundMuted,
                    }}
                  >
                    Select
                  </TextPrimitive>
                </Box>
                <Box
                  style={{
                    display: "inline-flex",
                    flexDirection: "row",
                    alignItems: "center",
                    gap: tokens.spacing["1.5"] ?? 6,
                  }}
                >
                  <Kbd keys={["Esc"]} size="xs" />
                  <TextPrimitive
                    as="span"
                    style={{
                      fontFamily,
                      fontSize: tokens.typography.xs.fontSize,
                      color: schemeTokens.foregroundMuted,
                    }}
                  >
                    Close
                  </TextPrimitive>
                </Box>
              </Box>
            </SurfaceFrame>
          </Box>
        </FocusScopePrimitive>
      </Box>
    </PortalPrimitive>
  );
}
