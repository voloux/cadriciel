import { useLayoutEffect, useMemo } from "react";

import { composeRefs } from "@voloux/ui/core";
import { PressablePrimitive } from "@voloux/ui/primitives";

import { TriggerContent } from "./TriggerContent.js";

import type { ReactElement } from "react";

import type { TriggerSlotProps } from "../types/trigger_slot_props.js";

/**
 * Connects a trigger with what it opens: a control gets the press and the state as props, and
 * content gets a button around it. A component stays mounted when it turns from one into the other,
 * for example once it has loaded its button.
 */
export function TriggerSlot(props: TriggerSlotProps): ReactElement {
  const { ref, renderContent, trigger } = props;
  const { attachNode, controller, isComponent, kind } = trigger;
  const isControl = kind === "control";
  const buttonRef = useMemo(
    () => composeRefs(attachNode, isControl ? undefined : ref),
    [attachNode, isControl, ref],
  );

  const { ariaControls, ariaExpanded, ariaHasPopup, id } = props;
  useLayoutEffect(() => {
    if (isComponent) {
      controller.setAttributes({
        id,
        "aria-controls": ariaControls,
        "aria-expanded": ariaExpanded === undefined ? undefined : String(ariaExpanded),
        "aria-haspopup": ariaHasPopup,
      });
    }
  }, [ariaControls, ariaExpanded, ariaHasPopup, controller, id, isComponent]);

  let slotProps: Record<string, unknown> | undefined;
  if (isControl) {
    slotProps = {
      "aria-controls": ariaControls,
      "aria-expanded": ariaExpanded,
      "aria-haspopup": ariaHasPopup,
      "aria-label": props.ariaLabel,
      "data-testid": props.testId,
      disabled: props.disabled,
      id,
      onClick: props.onPress,
      ...(isComponent
        ? {
            ariaControls,
            ariaExpanded,
            ariaHasPopup,
            ariaLabel: props.ariaLabel,
            onPress: props.onPress,
            testId: props.testId,
          }
        : {}),
    };
  } else if (kind === "unknown") {
    // Of two pressables around each other, only the inner one hears a finger.
    slotProps = { onPress: props.onPress };
  }

  const content = (
    <TriggerContent ref={isControl ? ref : undefined} slotProps={slotProps} trigger={trigger} />
  );
  if (isControl && !isComponent) {
    return content;
  }

  return (
    <PressablePrimitive
      ariaControls={ariaControls}
      ariaExpanded={ariaExpanded}
      ariaHasPopup={ariaHasPopup}
      ariaLabel={props.ariaLabel}
      disabled={props.disabled}
      id={id}
      onBlur={props.onBlur}
      onFocus={props.onFocus}
      onHoverIn={props.onHoverIn}
      onHoverOut={props.onHoverOut}
      onPress={props.onPress}
      onPressIn={props.onPressIn}
      onPressOut={props.onPressOut}
      passive={isControl}
      ref={buttonRef}
      // A component may draw a button, which must not stand in another one.
      render={isComponent ? <span /> : undefined}
      role={isComponent ? "button" : undefined}
      style={
        props.style ?? {
          display: "inline-flex",
          padding: 0,
          margin: 0,
          borderWidth: 0,
          backgroundColor: "transparent",
        }
      }
      tabIndex={isComponent ? 0 : undefined}
      testId={props.testId}
      type="button"
    >
      {renderContent === undefined ? content : renderContent(content)}
    </PressablePrimitive>
  );
}
