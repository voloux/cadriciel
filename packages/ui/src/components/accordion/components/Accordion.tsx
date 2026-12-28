import { useId, useMemo, useRef } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import {
  FontWeightStyleResolver,
  SurfaceEffectsResolver,
  toIdPart,
} from "../../../shared/index.js";
import { AccordionController } from "../controllers/accordion_controller.js";
import { AccordionStyleResolver } from "../styles/accordion_style_resolver.js";
import { AccordionItemPanel } from "./AccordionItemPanel.js";

import type { ReactElement } from "react";

import type { AccordionProps } from "../types/accordion_props.js";
import type { AccordionState } from "../types/accordion_state.js";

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
  const focusRingShadow = SurfaceEffectsResolver.resolveInsetFocusRingShadow(
    config.interaction.focusRing,
    schemeTokens,
  );
  const generatedId = useId();
  const baseId = props.id ?? generatedId;

  const headerRefs = useRef<unknown[]>([]);
  const { items, onOpenChange } = props;

  const itemDescriptors = useMemo(
    () => items.map((item) => ({ id: item.id, disabled: item.disabled })),
    [items],
  );

  const [state, controller] = useMvcController<AccordionState, AccordionController>(
    () =>
      new AccordionController({
        items: itemDescriptors,
        multiple: props.multiple,
        collapsible: props.collapsible,
        defaultOpenIds: props.defaultOpenIds,
        openIds: props.openIds,
      }),
    (ctrl) => {
      ctrl.syncOptions({
        items: itemDescriptors,
        multiple: props.multiple,
        collapsible: props.collapsible,
        defaultOpenIds: props.defaultOpenIds,
        openIds: props.openIds,
      });
    },
  );

  const containerStyle = useMemo(
    () => AccordionStyleResolver.resolveContainerStyle(props.style),
    [props.style],
  );
  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");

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
        role={props.ariaLabel !== undefined ? "group" : undefined}
        style={{ display: "flex", flexDirection: "column" }}
      >
        {items.map((item, idx) => {
          const isOpen = state.openIds.includes(item.id);
          const isDisabled = item.disabled === true;
          const isHovered = state.hoveredId === item.id && !isDisabled;
          const isPressed = state.pressedId === item.id && !isDisabled;
          const headerId = `${baseId}-header-${toIdPart(item.id)}`;
          const panelId = `${baseId}-panel-${toIdPart(item.id)}`;
          const triggerBg = AccordionStyleResolver.resolveTriggerBackground(
            isPressed,
            isHovered,
            schemeTokens,
          );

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
                ariaControls={isOpen ? panelId : undefined}
                ariaExpanded={isOpen}
                disabled={isDisabled}
                id={headerId}
                onBlur={() => {
                  controller.handleBlur(item.id);
                }}
                onFocus={() => {
                  controller.handleFocus(
                    item.id,
                    item.disabled,
                    focusModality.shouldShowFocusRing(),
                  );
                }}
                onHoverIn={() => {
                  controller.handleHoverIn(item.id, item.disabled);
                }}
                onHoverOut={() => {
                  controller.handleHoverOut(item.id);
                }}
                onKeyDown={(event) => {
                  controller.handleHeaderKeyDown(idx, event, headerRefs.current);
                }}
                onPress={() => {
                  controller.toggleItem(item.id, onOpenChange, haptics.trigger);
                }}
                onPressIn={() => {
                  controller.handlePressIn(item.id, item.disabled);
                }}
                onPressOut={() => {
                  controller.handlePressOut(item.id);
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
                  ...AccordionStyleResolver.resolveTriggerCorners({
                    radius: Math.max(0, tokens.radii.lg - config.surface.border.width),
                    isFirst: idx === 0,
                    isLast: idx === items.length - 1 && !isOpen,
                  }),
                  backgroundColor: triggerBg,
                  boxShadow: state.focusedId === item.id ? focusRingShadow : undefined,
                  textAlign: "start",
                  opacity: isDisabled ? config.interaction.disabledOpacity : 1,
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
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: tokens.spacing["0.5"] ?? 2,
                    flex: 1,
                  }}
                >
                  <TextPrimitive
                    as="span"
                    style={{
                      fontFamily,
                      fontSize: tokens.typography.md.fontSize,
                      lineHeight: `${String(tokens.typography.md.lineHeight)}px`,
                      fontWeight: FontWeightStyleResolver.resolve(
                        config.typography.weights.semibold,
                      ),
                      color: schemeTokens.foreground,
                    }}
                  >
                    {item.title}
                  </TextPrimitive>
                  {item.subtitle !== undefined ? (
                    <TextPrimitive
                      as="span"
                      style={{
                        fontFamily,
                        fontSize: tokens.typography.xs.fontSize,
                        lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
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
                  <Icon color={schemeTokens.foregroundMuted} name="chevron-down" size="md" />
                </Box>
              </PressablePrimitive>

              <AccordionItemPanel
                animateLayout={animateLayout}
                color={schemeTokens.foregroundMuted}
                fontFamily={fontFamily}
                fontSize={tokens.typography.sm.fontSize}
                headerId={headerId}
                lineHeight={tokens.typography.sm.lineHeight}
                open={isOpen}
                paddingBottom={tokens.spacing["4"] ?? 16}
                paddingInline={tokens.spacing["4"] ?? 16}
                paddingTop={tokens.spacing["1"] ?? 4}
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
