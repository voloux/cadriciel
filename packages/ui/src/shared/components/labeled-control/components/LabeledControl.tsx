import { useId, useMemo } from "react";

import { NestedEventGuard, composeRefs } from "@voloux/ui/core";
import { Box, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { FontWeightStyleResolver } from "../../../styles/font_weight_style_resolver.js";
import { hasElements } from "../../../utils/has_elements.js";
import { readNodeText } from "../../../utils/read_node_text.js";
import { PressTarget } from "../../press-target/index.js";
import { LabeledControlController } from "../controllers/labeled_control_controller.js";

import type { ReactElement } from "react";

import type { LabeledControlProps } from "../types/labeled_control_props.js";

/**
 * A check box, switch, or radio button with its label. A press anywhere on the row uses it.
 *
 * With plain text, the row is the control. A screen reader treats everything inside a control as
 * text, though. So a label with elements, such as a link to the terms, lies in front of the control
 * and names it.
 */
export function LabeledControl(props: LabeledControlProps): ReactElement {
  const {
    children,
    description,
    descriptionId,
    label,
    labelSize,
    style,
    textStyle,
    ref,
    ...control
  } = props;
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const labelId = useId();

  const controller = useMemo(() => new LabeledControlController(), []);
  const controlRef = useMemo(() => composeRefs(ref, controller.setControl), [controller, ref]);

  const hasLabel = label !== undefined;
  const hasDescription = description !== undefined;
  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const isInFront = hasElements(label) || hasElements(description);

  const text =
    hasLabel || hasDescription ? (
      <Box
        as="span"
        style={{
          display: "flex",
          flexDirection: "column",
          flexShrink: 1,
          gap: tokens.spacing["0.5"] ?? 2,
          position: isInFront ? "relative" : undefined,
          ...textStyle,
        }}
      >
        {hasLabel ? (
          <TextPrimitive
            as="span"
            id={labelId}
            style={{
              fontFamily,
              fontSize: labelSize.fontSize,
              lineHeight: `${String(labelSize.lineHeight)}px`,
              fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
              color: schemeTokens.foreground,
            }}
          >
            {label}
          </TextPrimitive>
        ) : null}
        {hasDescription ? (
          <TextPrimitive
            as="span"
            id={descriptionId}
            style={{
              fontFamily,
              fontSize: tokens.typography.sm.fontSize,
              lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
              color: schemeTokens.foregroundMuted,
            }}
          >
            {description}
          </TextPrimitive>
        ) : null}
      </Box>
    ) : null;

  if (!isInFront) {
    return (
      <PressablePrimitive
        {...control}
        ariaLabelledBy={hasLabel && control.ariaLabel === undefined ? labelId : undefined}
        ref={ref}
        style={style}
        suppressDefaultFocusRing
        type="button"
      >
        {children}
        {text}
      </PressablePrimitive>
    );
  }

  const hasOwnPosition = style?.position !== undefined && style.position !== "static";

  return (
    <Box
      as="span"
      dataAttributes={NestedEventGuard.PRESS_AREA}
      onClick={(event) => {
        controller.handleClick(event, control);
      }}
      onMouseDown={(event) => {
        controller.handleMouseDown(event);
      }}
      onPointerCancel={control.onPressOut}
      onPointerDown={(event) => {
        controller.handlePointerDown(event, control);
      }}
      onPointerEnter={(event) => {
        if (control.disabled !== true && event.pointerType !== "touch") {
          control.onHoverIn();
        }
      }}
      onPointerLeave={() => {
        control.onPressOut();
        control.onHoverOut();
      }}
      onPointerUp={control.onPressOut}
      style={{
        cursor: control.disabled === true ? "not-allowed" : "pointer",
        userSelect: "none",
        ...style,
        // The pressed area lies inside of this element.
        position: hasOwnPosition ? style.position : "relative",
      }}
    >
      <PressTarget
        {...control}
        ariaLabelledBy={hasLabel ? labelId : descriptionId}
        labelText={readNodeText(hasLabel ? label : description)}
        ref={controlRef}
      />
      {children}
      {text}
    </Box>
  );
}
