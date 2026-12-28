import { useCallback, useContext, useRef } from "react";

import { NestedEventGuard } from "@voloux/ui/core";
import { Box, DragOwnershipController, TextPrimitive } from "@voloux/ui/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import {
  DomInteractionController,
  FontWeightStyleResolver,
  UiLabelStyleResolver,
} from "../../../shared/index.js";
import { FormFieldContext } from "../context/form_field_context.js";

import type { ReactElement } from "react";

import type { BoxPointerEvent } from "@voloux/ui/primitives";

import type { FormFieldLabelProps } from "../types/form_field_label_props.js";

export function FormFieldLabel(props: FormFieldLabelProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const field = useContext(FormFieldContext);
  const scrubRef = useRef<{ readonly pointerId: number; lastX: number } | null>(null);

  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const hasScrub = field?.hasScrubHandler === true && !field.disabled;
  const triggerScrubDelta = field?.triggerScrubDelta;

  const handlePointerDown = useCallback(
    (event: BoxPointerEvent): void => {
      if (!hasScrub || DragOwnershipController.isSecondaryPress(event)) {
        return;
      }
      event.preventDefault();
      const pointerId = event.pointerId ?? 1;
      scrubRef.current = { pointerId, lastX: event.clientX };
      DomInteractionController.safeSetPointerCapture(event.currentTarget, pointerId);
    },
    [hasScrub],
  );

  const handlePointerMove = useCallback(
    (event: BoxPointerEvent): void => {
      const active = scrubRef.current;
      if (active === null || !hasScrub) {
        return;
      }
      const deltaPx = event.clientX - active.lastX;
      if (deltaPx !== 0) {
        active.lastX = event.clientX;
        triggerScrubDelta?.(deltaPx, {
          shift: "shiftKey" in event && event.shiftKey === true,
          alt: "altKey" in event && event.altKey === true,
        });
      }
    },
    [hasScrub, triggerScrubDelta],
  );

  const handlePointerEnd = useCallback((event: BoxPointerEvent): void => {
    const active = scrubRef.current;
    if (active === null) {
      return;
    }
    DomInteractionController.safeReleasePointerCapture(event.currentTarget, active.pointerId);
    scrubRef.current = null;
  }, []);

  return (
    <Box
      dataAttributes={hasScrub ? NestedEventGuard.PRESS_AREA : undefined}
      onLostPointerCapture={hasScrub ? handlePointerEnd : undefined}
      onPointerCancel={hasScrub ? handlePointerEnd : undefined}
      onPointerDown={hasScrub ? handlePointerDown : undefined}
      onPointerMove={hasScrub ? handlePointerMove : undefined}
      onPointerUp={hasScrub ? handlePointerEnd : undefined}
      style={{
        display: "inline-flex",
        alignItems: "center",
        cursor: hasScrub ? "ew-resize" : undefined,
        touchAction: hasScrub ? "none" : undefined,
        userSelect: hasScrub ? "none" : undefined,
      }}
    >
      <TextPrimitive
        as="label"
        htmlFor={field?.fieldId}
        id={field?.labelId}
        style={{
          fontFamily,
          fontSize: tokens.typography.sm.fontSize,
          lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
          fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
          color:
            field?.invalid === true ? schemeTokens.ramps.danger.step11 : schemeTokens.foreground,
          opacity: field?.disabled === true ? config.interaction.disabledOpacity : undefined,
          ...UiLabelStyleResolver.resolve(config),
          cursor: hasScrub ? "ew-resize" : undefined,
          ...props.style,
        }}
        testId={props.testId}
      >
        {props.children}
        {field?.required === true ? (
          <TextPrimitive
            as="span"
            ariaLabel="required"
            style={{ color: schemeTokens.ramps.danger.step11, marginInlineStart: 2 }}
          >
            *
          </TextPrimitive>
        ) : null}
      </TextPrimitive>
    </Box>
  );
}
