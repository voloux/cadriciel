import { useCallback, useMemo, useRef, useState } from "react";

import { fuzzyFilterItems } from "@voloux/core";
import { MotionView, useHaptics, usePresence, useReducedMotion } from "@voloux/motion";
import {
  Box,
  PressablePrimitive,
  StructuralIcon,
  TextInputPrimitive,
  TextPrimitive,
  useOutsidePress,
} from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import type { ReactElement } from "react";

import type { ReactionItem } from "../types/reaction-item.js";
import type { ReactionPickerProps } from "../types/reaction-picker-props.js";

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
  const haptics = useHaptics(config.interaction.haptics);

  const isDisabled = props.disabled === true;
  const isControlled = props.selectedIds !== undefined;
  const maxQuickCount =
    props.maxQuickCount !== undefined && props.maxQuickCount > 0 ? props.maxQuickCount : 6;

  const initialSelectedSet = useMemo<ReadonlySet<string>>(
    () => new Set(props.defaultSelectedIds ?? []),
    [props.defaultSelectedIds],
  );
  const containerRef = useRef<unknown>(null);

  const [uncontrolledSelected, setUncontrolledSelected] = useState<readonly string[]>(
    props.defaultSelectedIds ?? [],
  );
  const [expanded, setExpanded] = useState(false);
  const presence = usePresence(props.expandable === true && expanded, { exitDurationMs: 140 });
  const isExiting = presence.phase === "exiting";
  const [searchQuery, setSearchQuery] = useState("");
  const [activeGridIndex, setActiveGridIndex] = useState(0);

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

  const { onToggleReaction } = props;

  const handleToggle = useCallback(
    (reactionId: string): void => {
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
      haptics.trigger("selection");
      if (onToggleReaction !== undefined) {
        onToggleReaction(reactionId, nextSelected);
      }
    },
    [isDisabled, selectedSet, isControlled, haptics, onToggleReaction],
  );

  const closePopover = useCallback((): void => {
    setExpanded(false);
    setSearchQuery("");
    setActiveGridIndex(0);
  }, []);

  useOutsidePress(containerRef, closePopover, expanded);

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
    setExpanded((prev) => !prev);
  }, [isDisabled]);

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
        return;
      }
      if (event.key === "Enter") {
        const chosen = filteredGridReactions[activeGridIndex];
        if (chosen !== undefined) {
          event.preventDefault();
          handleToggle(chosen.id);
        }
      }
    },
    [expanded, closePopover, filteredGridReactions, activeGridIndex, handleToggle],
  );

  const fontFamily = config.typography.fontFamily.sans.join(", ");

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
            <PressablePrimitive
              ariaLabel={`${item.label} (${count})`}
              ariaPressed={isSelected}
              disabled={isDisabled}
              key={item.id}
              onPress={() => {
                handleToggle(item.id);
              }}
              style={{
                display: "inline-flex",
                padding: 0,
                borderWidth: 0,
                backgroundColor: "transparent",
                cursor: isDisabled ? "not-allowed" : "pointer",
              }}
              testId={props.testId !== undefined ? `${props.testId}-pill-${item.id}` : undefined}
              type="button"
            >
              <SurfaceFrame
                as="span"
                emphasis={isSelected ? "soft" : "outline"}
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
                    fontWeight: isSelected ? 600 : 500,
                    color: isSelected
                      ? schemeTokens.ramps.brand.step11
                      : schemeTokens.foregroundMuted,
                  }}
                >
                  {String(count)}
                </TextPrimitive>
              </SurfaceFrame>
            </PressablePrimitive>
          );
        })}

        {props.expandable === true ? (
          <PressablePrimitive
            ariaExpanded={expanded}
            ariaLabel={expanded ? "Hide all reactions" : "Show all reactions"}
            disabled={isDisabled}
            onPress={handleToggleExpand}
            style={{
              display: "inline-flex",
              padding: 0,
              borderWidth: 0,
              backgroundColor: "transparent",
              cursor: isDisabled ? "not-allowed" : "pointer",
            }}
            testId={props.testId !== undefined ? `${props.testId}-expand` : undefined}
            type="button"
          >
            <SurfaceFrame
              as="span"
              emphasis="outline"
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
                <StructuralIcon name="plus" size={14} />
              </MotionView>
            </SurfaceFrame>
          </PressablePrimitive>
        ) : null}
      </Box>

      {presence.isMounted ? (
        <SurfaceFrame
          emphasis="outline"
          radius={tokens.radii.lg}
          style={{
            position: "absolute",
            top: "100%",
            left: 0,
            marginTop: 6,
            zIndex: config.layout.zIndex.dropdown,
            minWidth: 260,
            display: "flex",
            flexDirection: "column",
            gap: 8,
            padding: 10,
            transformOrigin: "top left",
            animation: popoverAnimation,
          }}
          tier="floating"
          tone="neutral"
        >
          <Box
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              paddingInline: 8,
              borderRadius: tokens.radii.sm,
              borderWidth: 1,
              borderStyle: "solid",
              borderColor: schemeTokens.borderSubtle,
              backgroundColor: schemeTokens.canvas,
            }}
          >
            <StructuralIcon color={schemeTokens.foregroundMuted} name="search" size={14} />
            <TextInputPrimitive
              ariaLabel="Search reactions"
              disabled={isDisabled}
              onChangeText={(nextText) => {
                setSearchQuery(nextText);
                setActiveGridIndex(0);
              }}
              onKeyDown={handlePopoverKeyDown}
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
          </Box>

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
                <PressablePrimitive
                  ariaLabel={item.label}
                  ariaPressed={isSelected}
                  disabled={isDisabled}
                  key={`grid-${item.id}`}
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
                    props.testId !== undefined ? `${props.testId}-grid-item-${item.id}` : undefined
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
              );
            })}
          </Box>
        </SurfaceFrame>
      ) : null}
    </Box>
  );
}
