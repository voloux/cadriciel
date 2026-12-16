import { useCallback, useMemo, useRef, useState } from "react";

import { fuzzyFilterItems } from "@voloux/ui/core";
import { MotionView, usePresence, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  PortalPrimitive,
  PressablePrimitive,
  TextInputPrimitive,
  TextPrimitive,
  useOutsidePress,
} from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFloatingPosition } from "../../../hooks/use-floating-position.js";
import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { useLongPress } from "../../../hooks/use-long-press.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement } from "react";

import type { BoundingRect } from "@voloux/ui/core";

import type { ReactionItem } from "../types/reaction-item.js";
import type { ReactionPickerProps } from "../types/reaction-picker-props.js";

const DEFAULT_ANCHOR_RECT: BoundingRect = { x: 0, y: 0, width: 200, height: 32 };

function hasBoundingRect(
  node: unknown,
): node is {
  readonly getBoundingClientRect: () => {
    readonly left: number;
    readonly top: number;
    readonly width: number;
    readonly height: number;
  };
} {
  return (
    typeof node === "object" &&
    node !== null &&
    "getBoundingClientRect" in node &&
    typeof node.getBoundingClientRect === "function"
  );
}

function readAnchorRect(node: unknown): BoundingRect {
  if (hasBoundingRect(node)) {
    const rect = node.getBoundingClientRect();
    return { x: rect.left, y: rect.top, width: rect.width, height: rect.height };
  }
  return DEFAULT_ANCHOR_RECT;
}

function computeDisplayCount(
  item: ReactionItem,
  isControlled: boolean,
  isSelected: boolean,
  wasInitiallySelected: boolean,
): number {
  if (isControlled) {
    return item.count;
  }
  if (isSelected && !wasInitiallySelected) {
    return item.count + 1;
  }
  if (!isSelected && wasInitiallySelected) {
    return Math.max(0, item.count - 1);
  }
  return item.count;
}

export function ReactionPicker(props: ReactionPickerProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const reducedMotion = useReducedMotion();
  const tactile = useTactileFeedback();
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const isDisabled = props.disabled === true;
  const isControlled = props.selectedIds !== undefined;
  const maxQuickCount =
    props.maxQuickCount !== undefined && props.maxQuickCount > 0 ? props.maxQuickCount : 6;

  const initialSelectedSet = useMemo<ReadonlySet<string>>(
    () => new Set(props.defaultSelectedIds ?? []),
    [props.defaultSelectedIds],
  );
  const containerRef = useRef<unknown>(null);
  const panelRef = useRef<unknown>(null);
  const longPressTargetIdRef = useRef<string | null>(null);
  const suppressNextToggleRef = useRef(false);
  const outsidePressRefs = useMemo(() => [containerRef, panelRef], []);

  const [uncontrolledSelected, setUncontrolledSelected] = useState<readonly string[]>(
    props.defaultSelectedIds ?? [],
  );
  const [expanded, setExpanded] = useState(false);
  const [anchorRect, setAnchorRect] = useState<BoundingRect>(DEFAULT_ANCHOR_RECT);
  const presence = usePresence(props.expandable === true && expanded, { exitDurationMs: 140 });
  const isExiting = presence.phase === "exiting";
  const [searchQuery, setSearchQuery] = useState("");
  const [activeGridIndex, setActiveGridIndex] = useState(0);
  const [focusedId, setFocusedId] = useState<string | null>(null);

  const selectedSet = useMemo(
    () => new Set(props.selectedIds ?? uncontrolledSelected),
    [props.selectedIds, uncontrolledSelected],
  );

  const quickReactions = useMemo(
    () => props.reactions.slice(0, maxQuickCount),
    [props.reactions, maxQuickCount],
  );

  const filteredGridReactions = useMemo(() => {
    const matches = fuzzyFilterItems(
      props.reactions,
      searchQuery,
      (item) => `${item.label} ${item.emoji}`,
    );
    return matches.map((entry) => entry.item);
  }, [props.reactions, searchQuery]);

  const { onToggleReaction, onLongPressReaction } = props;

  const reactionLongPress = useLongPress({
    enabled: !isDisabled && onLongPressReaction !== undefined,
    onLongPress: () => {
      const targetId = longPressTargetIdRef.current;
      if (targetId !== null) {
        suppressNextToggleRef.current = true;
        onLongPressReaction?.(targetId);
      }
    },
  });

  const handleToggle = useCallback(
    (reactionId: string): void => {
      if (suppressNextToggleRef.current) {
        suppressNextToggleRef.current = false;
        return;
      }
      if (isDisabled) {
        return;
      }
      const nextSelected = !selectedSet.has(reactionId);
      if (!isControlled) {
        setUncontrolledSelected((prev) => {
          if (nextSelected) {
            return [...prev, reactionId];
          }
          return prev.filter((id) => id !== reactionId);
        });
      }
      tactile.trigger("selection");
      if (onToggleReaction !== undefined) {
        onToggleReaction(reactionId, nextSelected);
      }
    },
    [isDisabled, selectedSet, isControlled, tactile, onToggleReaction],
  );

  const closePopover = useCallback((): void => {
    setExpanded((prev) => {
      if (prev) {
        tactile.trigger("selection");
      }
      return false;
    });
    setSearchQuery("");
    setActiveGridIndex(0);
  }, [tactile]);

  useOutsidePress(outsidePressRefs, closePopover, expanded);

  const { ref: forwardedRef } = props;

  const assignRootRef = useCallback(
    (node: unknown): void => {
      containerRef.current = node;
      if (typeof forwardedRef === "function") {
        forwardedRef(node);
      } else if (forwardedRef !== null && forwardedRef !== undefined) {
        forwardedRef.current = node;
      }
    },
    [forwardedRef],
  );

  const handleToggleExpand = useCallback((): void => {
    if (isDisabled) {
      return;
    }
    setActiveGridIndex(0);
    tactile.trigger("selection");
    setExpanded((prev) => {
      if (!prev) {
        setAnchorRect(readAnchorRect(containerRef.current));
      }
      return !prev;
    });
  }, [isDisabled, tactile]);

  const handlePopoverKeyDown = useCallback(
    (event: { readonly key: string; readonly preventDefault: () => void }): void => {
      if (!expanded) {
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        closePopover();
        return;
      }
      if (filteredGridReactions.length === 0) {
        return;
      }
      if (event.key === "ArrowRight" || event.key === "ArrowDown") {
        event.preventDefault();
        setActiveGridIndex((prev) => (prev + 1) % filteredGridReactions.length);
        return;
      }
      if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
        event.preventDefault();
        setActiveGridIndex((prev) => (prev <= 0 ? filteredGridReactions.length - 1 : prev - 1));
      }
    },
    [expanded, closePopover, filteredGridReactions],
  );

  // Enter picks the highlighted reaction only from the search field. Grid buttons already
  // toggle their own reaction through onPress, so handling Enter for them here would toggle twice.
  const handleSearchKeyDown = useCallback(
    (event: { readonly key: string; readonly preventDefault: () => void }): void => {
      if (!expanded || event.key !== "Enter") {
        return;
      }
      const chosen = filteredGridReactions[activeGridIndex];
      if (chosen !== undefined) {
        event.preventDefault();
        handleToggle(chosen.id);
      }
    },
    [expanded, filteredGridReactions, activeGridIndex, handleToggle],
  );

  const floatingPosition = useFloatingPosition({
    open: props.expandable === true && expanded,
    anchorRect,
    floatingRect: { x: 0, y: 0, width: 260, height: 220 },
    placement: "bottom-start",
    offset: 6,
  });

  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");

  let popoverAnimation: string | undefined;
  if (!reducedMotion) {
    popoverAnimation = isExiting
      ? "vx-scale-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards"
      : "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";
  }

  return (
    <Box
      ariaLabel={props.ariaLabel ?? "Reactions"}
      id={props.id}
      onKeyDown={handlePopoverKeyDown}
      ref={assignRootRef}
      role="group"
      style={{
        position: "relative",
        display: "flex",
        flexDirection: "column",
        gap: 8,
        fontFamily,
        ...props.style,
      }}
      testId={props.testId}
    >
      <Box
        style={{
          display: "flex",
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 6,
        }}
      >
        {quickReactions.map((item) => {
          const isSelected = selectedSet.has(item.id);
          const count = computeDisplayCount(
            item,
            isControlled,
            isSelected,
            initialSelectedSet.has(item.id),
          );

          return (
            <Box
              as="span"
              key={item.id}
              onPointerCancel={reactionLongPress.handlers.onPointerCancel}
              onPointerDown={(event) => {
                suppressNextToggleRef.current = false;
                longPressTargetIdRef.current = item.id;
                reactionLongPress.handlers.onPointerDown(event);
              }}
              onPointerLeave={reactionLongPress.handlers.onPointerLeave}
              onPointerMove={reactionLongPress.handlers.onPointerMove}
              onPointerUp={reactionLongPress.handlers.onPointerUp}
              style={{ display: "inline-flex" }}
            >
              <PressablePrimitive
                ariaLabel={`${item.label} (${count})`}
                ariaPressed={isSelected}
                disabled={isDisabled}
                onBlur={() => {
                  setFocusedId((prev) => (prev === item.id ? null : prev));
                }}
                onFocus={() => {
                  setFocusedId(shouldShowFocusRing() ? item.id : null);
                }}
                onPress={() => {
                  handleToggle(item.id);
                }}
                style={{
                  display: "inline-flex",
                  padding: 0,
                  borderWidth: 0,
                  backgroundColor: "transparent",
                  outline: "none",
                  cursor: isDisabled ? "not-allowed" : "pointer",
                }}
                suppressDefaultFocusRing
                testId={props.testId !== undefined ? `${props.testId}-pill-${item.id}` : undefined}
                type="button"
              >
                <SurfaceFrame
                  as="span"
                  emphasis={isSelected ? "soft" : config.defaults.input.emphasis}
                  focused={focusedId === item.id}
                  radius={tokens.radii.full}
                  state={isSelected ? "selected" : "rest"}
                  style={{
                    display: "inline-flex",
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 4,
                    paddingBlock: 4,
                    paddingInline: 9,
                    transition: reducedMotion
                      ? undefined
                      : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                    animation:
                      isSelected && !reducedMotion
                        ? "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                        : undefined,
                  }}
                  tier="raised"
                  tone={isSelected ? "brand" : "neutral"}
                >
                  <TextPrimitive
                    as="span"
                    style={{
                      fontSize: tokens.typography.sm.fontSize,
                      lineHeight: `${tokens.typography.sm.lineHeight}px`,
                    }}
                  >
                    {item.emoji}
                  </TextPrimitive>
                  <TextPrimitive
                    as="span"
                    style={{
                      fontSize: tokens.typography.xs.fontSize,
                      fontWeight: resolveFontWeight(
                        isSelected
                          ? config.typography.weights.semibold
                          : config.typography.weights.medium,
                      ),
                      fontVariantNumeric: "tabular-nums",
                      color: isSelected
                        ? schemeTokens.ramps.brand.step11
                        : schemeTokens.foregroundMuted,
                    }}
                  >
                    {String(count)}
                  </TextPrimitive>
                </SurfaceFrame>
              </PressablePrimitive>
            </Box>
          );
        })}

        {props.expandable === true ? (
          <PressablePrimitive
            ariaExpanded={expanded}
            ariaLabel={expanded ? "Hide all reactions" : "Show all reactions"}
            disabled={isDisabled}
            onBlur={() => {
              setFocusedId((prev) => (prev === "__expand__" ? null : prev));
            }}
            onFocus={() => {
              setFocusedId(shouldShowFocusRing() ? "__expand__" : null);
            }}
            onPress={handleToggleExpand}
            style={{
              display: "inline-flex",
              padding: 0,
              borderWidth: 0,
              backgroundColor: "transparent",
              outline: "none",
              cursor: isDisabled ? "not-allowed" : "pointer",
            }}
            suppressDefaultFocusRing
            testId={props.testId !== undefined ? `${props.testId}-expand` : undefined}
            type="button"
          >
            <SurfaceFrame
              as="span"
              emphasis={config.defaults.input.emphasis}
              focused={focusedId === "__expand__"}
              radius={tokens.radii.full}
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: 28,
                height: 28,
              }}
              tier="raised"
              tone="neutral"
            >
              <MotionView
                rotate={expanded ? 45 : 0}
                style={{ display: "inline-flex", alignItems: "center", justifyContent: "center" }}
                tier="micro"
              >
                <Icon name="plus-lg" size={14} />
              </MotionView>
            </SurfaceFrame>
          </PressablePrimitive>
        ) : null}
      </Box>

      {presence.isMounted ? (
        <PortalPrimitive layer={config.layout.zIndex.dropdown} visible={presence.isMounted}>
          <Box
            ref={panelRef}
            style={{
              position: "fixed",
              left: floatingPosition.x,
              top: floatingPosition.y,
              zIndex: config.layout.zIndex.dropdown,
              fontFamily,
            }}
          >
            <SurfaceFrame
              emphasis="soft"
              radius={tokens.radii.lg}
              style={{
                minWidth: 260,
                display: "flex",
                flexDirection: "column",
                gap: 8,
                padding: 10,
                transformOrigin: floatingPosition.placement.startsWith("top")
                  ? "bottom left"
                  : "top left",
                animation: popoverAnimation,
              }}
              tier="floating"
              tone="neutral"
            >
              <SurfaceFrame
                emphasis={config.defaults.input.emphasis}
                radius={tokens.radii.sm}
                style={{
                  display: "flex",
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  paddingInline: 8,
                }}
                tier="recessed"
                tone="neutral"
              >
                <Icon color={schemeTokens.foregroundMuted} name="search" size={14} />
                <TextInputPrimitive
                  ariaLabel="Search reactions"
                  disabled={isDisabled}
                  onChangeText={(nextText) => {
                    setSearchQuery(nextText);
                    setActiveGridIndex(0);
                  }}
                  onKeyDown={handleSearchKeyDown}
                  placeholder={props.searchPlaceholder ?? "Search reactions..."}
                  style={{
                    flex: 1,
                    borderWidth: 0,
                    outline: "none",
                    backgroundColor: "transparent",
                    color: schemeTokens.foreground,
                    fontFamily,
                    fontSize: tokens.typography.sm.fontSize,
                    paddingBlock: 6,
                  }}
                  testId={props.testId !== undefined ? `${props.testId}-search` : undefined}
                  value={searchQuery}
                />
              </SurfaceFrame>

              <Box
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(64px, 1fr))",
                  gap: 6,
                }}
                testId={props.testId !== undefined ? `${props.testId}-grid` : undefined}
              >
                {filteredGridReactions.map((item, idx) => {
                  const isSelected = selectedSet.has(item.id);
                  const isHighlighted = idx === activeGridIndex;
                  let itemBg = "transparent";
                  if (isSelected) {
                    itemBg = schemeTokens.ramps.brand.step3;
                  } else if (isHighlighted) {
                    itemBg = schemeTokens.ramps.neutral.step3;
                  }
                  return (
                    <Box
                      as="span"
                      key={`grid-${item.id}`}
                      onPointerCancel={reactionLongPress.handlers.onPointerCancel}
                      onPointerDown={(event) => {
                        suppressNextToggleRef.current = false;
                        longPressTargetIdRef.current = item.id;
                        reactionLongPress.handlers.onPointerDown(event);
                      }}
                      onPointerLeave={reactionLongPress.handlers.onPointerLeave}
                      onPointerMove={reactionLongPress.handlers.onPointerMove}
                      onPointerUp={reactionLongPress.handlers.onPointerUp}
                      style={{ display: "flex", width: "100%" }}
                    >
                      <PressablePrimitive
                        ariaLabel={item.label}
                        ariaPressed={isSelected}
                        disabled={isDisabled}
                        onHoverIn={() => {
                          setActiveGridIndex(idx);
                        }}
                        onPress={() => {
                          handleToggle(item.id);
                        }}
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 2,
                          width: "100%",
                          paddingBlock: 6,
                          paddingInline: 4,
                          borderRadius: tokens.radii.sm,
                          borderWidth: 1,
                          borderStyle: "solid",
                          borderColor:
                            isSelected || isHighlighted
                              ? schemeTokens.ramps.brand.step8
                              : schemeTokens.borderSubtle,
                          backgroundColor: itemBg,
                          cursor: isDisabled ? "not-allowed" : "pointer",
                          transition: reducedMotion
                            ? undefined
                            : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                        }}
                        testId={
                          props.testId !== undefined
                            ? `${props.testId}-grid-item-${item.id}`
                            : undefined
                        }
                        type="button"
                      >
                        <TextPrimitive as="span" style={{ fontSize: 18 }}>
                          {item.emoji}
                        </TextPrimitive>
                        <TextPrimitive
                          as="span"
                          style={{
                            fontSize: tokens.typography.xs.fontSize,
                            color: schemeTokens.foregroundMuted,
                          }}
                        >
                          {item.label}
                        </TextPrimitive>
                      </PressablePrimitive>
                    </Box>
                  );
                })}
              </Box>
            </SurfaceFrame>
          </Box>
        </PortalPrimitive>
      ) : null}
    </Box>
  );
}
