import { useCallback, useContext, useMemo, useRef, useState } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useReducedMotion, useSlidingIndicator } from "@voloux/ui/motion";
import { Box } from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useSurfaceContent,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { TonalFillResolver, TokenCompilerController } from "@voloux/ui/tokens";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import {
  ButtonRadiusResolver,
  PaintStyleResolver,
  readNodeText,
  SurfaceEffectsResolver,
} from "../../../shared/index.js";
import { FormFieldContext, useFormFieldChange, useFormFieldValue } from "../../form-field/index.js";
import { SegmentedControlController } from "../controllers/segmented_control_controller.js";
import { SegmentButton } from "./SegmentButton.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { SegmentPointerEvent } from "../types/segment_pointer_event.js";
import type { SegmentedControlProps } from "../types/segmented_control_props.js";
import type { SegmentedControlState } from "../types/segmented_control_state.js";

export function SegmentedControl<TValue extends string = string>(
  props: SegmentedControlProps<TValue>,
): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const given = useMemo(() => PaintStyleResolver.split(props.style), [props.style]);
  const { activeTokens: schemeTokens } = useSurfaceContent({
    tier: "recessed",
    emphasis: "soft",
    tone: "neutral",
    fill: given.fill,
  });
  const { direction } = useVolouxContext();
  const formField = useContext(FormFieldContext);
  const reducedMotion = useReducedMotion();
  const tactile = useTactileFeedback();
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const itemRefs = useRef<unknown[]>([]);
  const trackRef = useRef<unknown>(null);
  const [activeSegmentEl, setActiveSegmentEl] = useState<unknown>(null);

  const isControlled = props.value !== undefined;
  const isGroupDisabled = props.disabled === true || formField?.disabled === true;
  const fullWidth = props.fullWidth === true;
  const size = props.size ?? "md";
  const tone = props.tone ?? "brand";
  const isRtl = direction === "rtl";
  const scrubEnabled =
    !isGroupDisabled && props.options.length > 1 && config.interaction.scrubbing.enabled;

  const optionDescriptors = useMemo(
    () => props.options.map((option) => ({ value: option.value, disabled: option.disabled })),
    [props.options],
  );

  const { onChange, options: propOptions } = props;
  const handleValueChange = useFormFieldChange((nextValue: string): void => {
    const matched = propOptions.find((option) => option.value === nextValue);
    if (matched !== undefined) {
      onChange?.(matched.value);
    }
  });

  const [state, controller] = useMvcController<SegmentedControlState, SegmentedControlController>(
    () =>
      new SegmentedControlController({
        options: optionDescriptors,
        initialValue: props.value,
        defaultValue: props.defaultValue,
        controlled: isControlled,
        disabled: isGroupDisabled,
      }),
    (instance) => {
      instance.syncOptions({
        options: optionDescriptors,
        controlled: isControlled,
        value: props.value,
        disabled: isGroupDisabled,
        onChange: handleValueChange,
      });
    },
  );
  useFormFieldValue(state.selectedValue);

  const triggerSelection = useCallback((): void => {
    tactile.trigger("selection");
  }, [tactile]);

  const handleTrackPointerDown = useCallback(
    (event: SegmentPointerEvent): void => {
      controller.handleTrackPointerDown(event, scrubEnabled);
    },
    [controller, scrubEnabled],
  );

  const handleTrackPointerMove = useCallback(
    (event: SegmentPointerEvent): void => {
      controller.handleTrackPointerMove(event, {
        scrubEnabled,
        itemNodes: itemRefs.current,
        onActiveSegmentNode: setActiveSegmentEl,
        onTactile: triggerSelection,
      });
    },
    [controller, scrubEnabled, triggerSelection],
  );

  const handleTrackPointerEnd = useCallback(
    (event: SegmentPointerEvent): void => {
      controller.handleTrackPointerEnd(event);
    },
    [controller],
  );

  const animateIndicator = config.motion.layoutTransitions && !reducedMotion;

  const indicator = useSlidingIndicator({
    containerRef: trackRef,
    activeElement: state.selectedIndex >= 0 ? activeSegmentEl : null,
    orientation: "horizontal",
    reducedMotion: !animateIndicator,
  });

  const trackPadding = tokens.spacing["1"] ?? 4;
  const outerRadius =
    typeof given.paint.borderRadius === "number"
      ? given.paint.borderRadius
      : ButtonRadiusResolver.resolve(tokens, "lg");
  const innerRadius = TokenCompilerController.computeConcentricRadius(
    outerRadius,
    trackPadding,
    config.geometry.concentricRadius,
    config.geometry.concentricRadiusFloor,
  );
  const controlHeight = tokens.controlHeights[size];
  const itemHeight = Math.max(24, controlHeight - trackPadding * 2);
  // Segments that share a given width only need a small gap around their labels.
  const itemPaddingInline = fullWidth ? (tokens.spacing["1"] ?? 4) : (tokens.spacing["3"] ?? 12);
  const typo = tokens.typography[size];
  const optionCount = props.options.length;
  // Next to long text, every segment keeps room for the longest word of all labels.
  const longestWord = props.options
    .flatMap((option) => (readNodeText(option.label) ?? "").split(/\s+/u))
    .reduce((longest, word) => (word.length > longest.length ? word : longest), "");

  const containerStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: fullWidth ? "flex" : "inline-flex",
      width: fullWidth ? "100%" : undefined,
      maxWidth: "100%",
      boxSizing: "border-box",
      touchAction: scrubEnabled ? "none" : undefined,
      userSelect: scrubEnabled ? "none" : undefined,
    };
    return { ...base, ...given.outer };
  }, [fullWidth, given.outer, scrubEnabled]);

  const focusRingShadow = SurfaceEffectsResolver.resolveFocusRingShadow(
    config.interaction.focusRing,
    schemeTokens,
  );

  // The pill slides between the segments once they are measured. Before that, and on React Native,
  // it fills the selected segment.
  const pill =
    state.selectedIndex >= 0 && optionCount > 0 ? (
      <SurfaceFrame
        as="span"
        emphasis="solid"
        radius={innerRadius}
        state="selected"
        style={{
          position: "absolute",
          ...(indicator.ready ? { top: 0, left: 0, ...indicator.indicatorStyle } : { inset: 0 }),
          boxSizing: "border-box",
          pointerEvents: "none",
          zIndex: 0,
        }}
        testID={props.testId !== undefined ? `${props.testId}-indicator` : undefined}
        tier="raised"
        tone={tone}
      />
    ) : null;

  return (
    <Box
      ariaDescribedBy={formField?.describedBy}
      ariaInvalid={formField?.invalid === true ? true : undefined}
      ariaLabel={props.ariaLabel}
      ariaLabelledBy={props.ariaLabel === undefined ? formField?.labelId : undefined}
      ariaRequired={formField?.required === true ? true : undefined}
      id={props.id ?? formField?.fieldId}
      onLostPointerCapture={handleTrackPointerEnd}
      onPointerCancel={handleTrackPointerEnd}
      onPointerDown={handleTrackPointerDown}
      onPointerMove={handleTrackPointerMove}
      onPointerUp={handleTrackPointerEnd}
      ref={props.ref}
      role="radiogroup"
      style={containerStyle}
      testId={props.testId}
    >
      <SurfaceFrame
        emphasis="soft"
        fill={given.fill}
        padding={trackPadding}
        radius={outerRadius}
        ref={trackRef}
        state={isGroupDisabled ? "disabled" : "rest"}
        style={{
          position: "relative",
          display: "grid",
          // `0%` counts as nothing in a narrow container, but as the content for the size that the
          // control asks for.
          gridTemplateColumns:
            optionCount > 0 ? `repeat(${String(optionCount)}, minmax(0%, 1fr))` : undefined,
          alignItems: "stretch",
          minHeight: controlHeight,
          width: fullWidth ? "100%" : "fit-content",
          maxWidth: "100%",
          flexShrink: 1,
          boxSizing: "border-box",
          ...given.paint,
        }}
        tier="recessed"
        tone="neutral"
      >
        {indicator.ready ? pill : null}

        {props.options.map((option, idx) => {
          const isSelected = idx === state.selectedIndex;
          const isItemDisabled = isGroupDisabled || option.disabled === true;
          const isTabTarget = idx === state.tabTargetIndex;
          const isHovered = state.hoveredIndex === idx;
          const isPressed = state.pressedIndex === idx;
          const isFocused = state.focusedIndex === idx;
          let textColor = schemeTokens.foregroundMuted;
          if (isSelected) {
            textColor = schemeTokens.ramps[tone].onSolid;
          } else if (isHovered && !isItemDisabled) {
            textColor = schemeTokens.foreground;
          }
          let itemBg = "transparent";
          if (!isSelected && !isItemDisabled) {
            if (isPressed) {
              itemBg = TonalFillResolver.resolve(schemeTokens, "medium");
            } else if (isHovered) {
              itemBg = TonalFillResolver.resolve(schemeTokens);
            }
          }

          return (
            <SegmentButton
              focusRingShadow={focusRingShadow}
              fontSize={typo.fontSize}
              innerRadius={innerRadius}
              isFaded={option.disabled === true && !isGroupDisabled}
              isFocused={isFocused}
              isHovered={isHovered}
              isItemDisabled={isItemDisabled}
              isPressed={isPressed}
              isSelected={isSelected}
              isTabTarget={isTabTarget}
              itemBg={itemBg}
              itemHeight={itemHeight}
              key={option.value}
              lineHeight={typo.lineHeight}
              longestWord={longestWord}
              onBlur={() => {
                controller.handleItemBlur(idx);
              }}
              onFocus={() => {
                controller.handleItemFocus(idx, shouldShowFocusRing());
              }}
              onHoverIn={() => {
                controller.handleItemHoverIn(idx, isItemDisabled);
              }}
              onHoverOut={() => {
                controller.handleItemHoverOut(idx);
              }}
              onKeyDown={(event) => {
                controller.handleKeyDown(idx, event, {
                  isRtl,
                  itemNodes: itemRefs.current,
                  onTactile: triggerSelection,
                });
              }}
              onPress={() => {
                controller.handleSegmentPress(option.value, triggerSelection);
              }}
              onPressIn={() => {
                controller.handleItemPressIn(idx, isItemDisabled);
              }}
              onPressOut={() => {
                controller.handleItemPressOut(idx);
              }}
              option={option}
              paddingInline={itemPaddingInline}
              pill={isSelected && !indicator.ready ? pill : null}
              reducedMotion={reducedMotion}
              setItemRef={(node) => {
                itemRefs.current[idx] = node;
                if (isSelected && node !== null) {
                  setActiveSegmentEl(node);
                }
              }}
              testId={
                props.testId !== undefined ? `${props.testId}-option-${option.value}` : undefined
              }
              textColor={textColor}
            />
          );
        })}
      </SurfaceFrame>
    </Box>
  );
}
