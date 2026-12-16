import { useCallback, useId, useMemo, useRef, useState } from "react";

import { createDisclosureMachine, createRovingFocusController } from "@voloux/ui/core";
import { useCollapsible, useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { focusDomElement } from "../../../utils/focus-dom-element.js";
import { resolveFocusRingShadow } from "../../../utils/resolve-focus-ring-shadow.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement, ReactNode } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { AccordionProps } from "../types/accordion-props.js";

interface AccordionKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}

type AccordionNavKey = "ArrowUp" | "ArrowDown" | "Home" | "End";

function isAccordionNavKey(key: string): key is AccordionNavKey {
  return key === "ArrowUp" || key === "ArrowDown" || key === "Home" || key === "End";
}

interface AccordionItemPanelProps {
  readonly open: boolean;
  readonly animateLayout: boolean;
  readonly headerId: string;
  readonly panelId: string;
  readonly testId: string | undefined;
  readonly paddingInline: number;
  readonly paddingBottom: number;
  readonly fontFamily: string;
  readonly fontSize: number;
  readonly lineHeight: number;
  readonly color: string;
  readonly children: ReactNode;
}

function AccordionItemPanel(props: AccordionItemPanelProps): ReactElement | null {
  const {
    open,
    animateLayout,
    headerId,
    panelId,
    testId,
    paddingInline,
    paddingBottom,
    fontFamily,
    fontSize,
    lineHeight,
    color,
    children,
  } = props;

  const collapsible = useCollapsible({ open, durationMs: animateLayout ? undefined : 0 });

  if (!collapsible.isMounted) {
    return null;
  }

  return (
    <Box
      ariaLabelledBy={headerId}
      id={panelId}
      role="region"
      style={{
        display: "grid",
        gridTemplateRows: collapsible.isExpanded ? "1fr" : "0fr",
        opacity: collapsible.isExpanded ? 1 : 0,
        pointerEvents: collapsible.isExpanded ? undefined : "none",
        transition: animateLayout
          ? "grid-template-rows var(--vx-motion-duration-base) var(--vx-motion-ease-standard), opacity var(--vx-motion-duration-base) var(--vx-motion-ease-standard)"
          : "none",
      }}
      testId={testId}
    >
      <Box style={{ overflow: "hidden", minHeight: 0 }}>
        <Box
          style={{
            paddingInline,
            paddingBottom,
            fontFamily,
            fontSize,
            lineHeight: `${String(lineHeight)}px`,
            color,
            boxSizing: "border-box",
          }}
        >
          {children}
        </Box>
      </Box>
    </Box>
  );
}

export function Accordion(props: AccordionProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const haptics = useTactileFeedback();
  const focusModality = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const animateLayout = config.motion.layoutTransitions && !reducedMotion;
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [pressedId, setPressedId] = useState<string | null>(null);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const focusRingShadow = resolveFocusRingShadow(config.interaction.focusRing, schemeTokens);
  const generatedId = useId();
  const baseId = props.id ?? generatedId;

  const isMultiple = props.multiple === true;
  const isCollapsible = props.collapsible ?? true;
  const isControlled = props.openIds !== undefined;

  const [uncontrolledOpenIds, setUncontrolledOpenIds] = useState<readonly string[]>(() => {
    const initialMachine = createDisclosureMachine({
      mode: isMultiple ? "multiple" : "single",
      collapsible: isCollapsible,
      initialOpenIds: props.defaultOpenIds,
    });
    return initialMachine.getOpenIds();
  });

  const activeOpenIds = props.openIds ?? uncontrolledOpenIds;
  const headerRefs = useRef<unknown[]>([]);

  const disabledIndices = useMemo(() => {
    const indices: number[] = [];
    for (let i = 0; i < props.items.length; i += 1) {
      if (props.items[i]?.disabled === true) {
        indices.push(i);
      }
    }
    return indices;
  }, [props.items]);

  const { items, onOpenChange } = props;

  const handleToggleItem = useCallback(
    (itemId: string, disabled: boolean | undefined): void => {
      if (disabled === true) {
        return;
      }
      const machine = createDisclosureMachine({
        mode: isMultiple ? "multiple" : "single",
        collapsible: isCollapsible,
        initialOpenIds: activeOpenIds,
      });
      const nextOpenIds = machine.toggle(itemId);
      if (!isControlled) {
        setUncontrolledOpenIds(nextOpenIds);
      }
      haptics.trigger("selection");
      if (onOpenChange !== undefined) {
        onOpenChange(nextOpenIds);
      }
    },
    [isMultiple, isCollapsible, activeOpenIds, isControlled, haptics, onOpenChange],
  );

  const handleHeaderKeyDown = useCallback(
    (currentIndex: number, event: AccordionKeyEvent): void => {
      if (!isAccordionNavKey(event.key)) {
        return;
      }
      const controller = createRovingFocusController({
        count: items.length,
        orientation: "vertical",
        wrap: true,
        initialIndex: currentIndex,
        disabledIndices,
      });
      const nextIndex = controller.move(event.key);
      if (nextIndex >= 0 && nextIndex !== currentIndex) {
        event.preventDefault();
        focusDomElement(headerRefs.current[nextIndex]);
      }
    },
    [items.length, disabledIndices],
  );

  const containerStyle = useMemo((): PrimitiveStyle => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      width: "100%",
      boxSizing: "border-box",
      overflow: "hidden",
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [props.style]);

  return (
    <SurfaceFrame
      emphasis="soft"
      id={props.id}
      padding={0}
      radius={tokens.radii.lg}
      ref={props.ref}
      style={containerStyle}
      testID={props.testId}
      tier="raised"
      tone="neutral"
    >
      <Box
        ariaLabel={props.ariaLabel}
        // A name on a role-less element is ignored by assistive technology.
        role={props.ariaLabel !== undefined ? "group" : undefined}
        style={{ display: "flex", flexDirection: "column" }}
      >
        {items.map((item, idx) => {
          const isOpen = activeOpenIds.includes(item.id);
          const isDisabled = item.disabled === true;
          const isHovered = hoveredId === item.id && !isDisabled;
          const isPressed = pressedId === item.id && !isDisabled;
          const headerId = `${baseId}-header-${item.id}`;
          const panelId = `${baseId}-panel-${item.id}`;
          let triggerBg = "transparent";
          if (isPressed) {
            triggerBg = schemeTokens.ramps.neutral.step3;
          } else if (isHovered) {
            triggerBg = schemeTokens.ramps.neutral.step2;
          }

          return (
            <Box
              key={item.id}
              style={{
                display: "flex",
                flexDirection: "column",
                borderWidth: 0,
                borderStyle: "solid",
                borderBottomWidth:
                  idx < items.length - 1 ? Math.max(1, config.surface.border.width) : 0,
                borderBottomColor: schemeTokens.borderSubtle,
              }}
              testId={props.testId !== undefined ? `${props.testId}-item-${item.id}` : undefined}
            >
              <PressablePrimitive
                ariaControls={panelId}
                ariaExpanded={isOpen}
                disabled={isDisabled}
                id={headerId}
                onBlur={() => {
                  setFocusedId((prev) => (prev === item.id ? null : prev));
                }}
                onFocus={() => {
                  if (!isDisabled && focusModality.shouldShowFocusRing()) {
                    setFocusedId(item.id);
                  }
                }}
                onHoverIn={() => {
                  if (!isDisabled) {
                    setHoveredId(item.id);
                  }
                }}
                onHoverOut={() => {
                  setHoveredId((prev) => (prev === item.id ? null : prev));
                  setPressedId((prev) => (prev === item.id ? null : prev));
                }}
                onKeyDown={(event) => {
                  handleHeaderKeyDown(idx, event);
                }}
                onPress={() => {
                  handleToggleItem(item.id, item.disabled);
                }}
                onPressIn={() => {
                  if (!isDisabled) {
                    setPressedId(item.id);
                  }
                }}
                onPressOut={() => {
                  setPressedId((prev) => (prev === item.id ? null : prev));
                }}
                ref={(node) => {
                  headerRefs.current[idx] = node;
                }}
                style={{
                  display: "flex",
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: tokens.spacing["3"] ?? 12,
                  width: "100%",
                  paddingInline: tokens.spacing["4"] ?? 16,
                  paddingBlock: tokens.spacing["3"] ?? 12,
                  borderWidth: 0,
                  outlineStyle: "none",
                  backgroundColor: triggerBg,
                  boxShadow: focusedId === item.id ? focusRingShadow : undefined,
                  textAlign: "start",
                  opacity: isDisabled ? 0.5 : 1,
                  transition: reducedMotion
                    ? undefined
                    : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                  boxSizing: "border-box",
                }}
                testId={
                  props.testId !== undefined ? `${props.testId}-trigger-${item.id}` : undefined
                }
                type="button"
              >
                <Box
                  as="span"
                  style={{ display: "flex", flexDirection: "column", gap: 2, flex: 1 }}
                >
                  <TextPrimitive
                    as="span"
                    style={{
                      fontFamily:
                        config.typography.fontFamily[config.typography.roles.ui].join(", "),
                      fontSize: tokens.typography.md.fontSize,
                      lineHeight: `${tokens.typography.md.lineHeight}px`,
                      fontWeight: resolveFontWeight(config.typography.weights.semibold),
                      color: schemeTokens.foreground,
                    }}
                  >
                    {item.title}
                  </TextPrimitive>
                  {item.subtitle !== undefined ? (
                    <TextPrimitive
                      as="span"
                      style={{
                        fontFamily:
                          config.typography.fontFamily[config.typography.roles.ui].join(", "),
                        fontSize: tokens.typography.xs.fontSize,
                        lineHeight: `${tokens.typography.xs.lineHeight}px`,
                        color: schemeTokens.foregroundMuted,
                      }}
                    >
                      {item.subtitle}
                    </TextPrimitive>
                  ) : null}
                </Box>

                <Box
                  ariaHidden
                  as="span"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
                    transition: reducedMotion
                      ? undefined
                      : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
                  }}
                >
                  <Icon color={schemeTokens.foregroundMuted} name="chevron-down" size={16} />
                </Box>
              </PressablePrimitive>

              <AccordionItemPanel
                animateLayout={animateLayout}
                color={schemeTokens.foregroundMuted}
                fontFamily={config.typography.fontFamily[config.typography.roles.ui].join(", ")}
                fontSize={tokens.typography.sm.fontSize}
                headerId={headerId}
                lineHeight={tokens.typography.sm.lineHeight}
                open={isOpen}
                paddingBottom={tokens.spacing["4"] ?? 16}
                paddingInline={tokens.spacing["4"] ?? 16}
                panelId={panelId}
                testId={props.testId !== undefined ? `${props.testId}-panel-${item.id}` : undefined}
              >
                {item.content}
              </AccordionItemPanel>
            </Box>
          );
        })}
      </Box>
    </SurfaceFrame>
  );
}
