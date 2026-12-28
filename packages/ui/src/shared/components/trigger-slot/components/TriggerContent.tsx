import { cloneElement, Fragment, isValidElement } from "react";

import { ControlScopeContext } from "@voloux/ui/core";
import { Box, SlotPrimitive } from "@voloux/ui/primitives";

import type { ReactElement } from "react";

import type { TriggerContentProps } from "../types/trigger_content_props.js";

/** The trigger that an app has passed, with the props that connect it to what it opens. */
export function TriggerContent(props: TriggerContentProps): ReactElement {
  const { content, controller, wrappers } = props.trigger;

  const trigger =
    isValidElement(content) && content.type !== Fragment ? (
      <ControlScopeContext value={controller}>
        <SlotPrimitive ref={props.ref} slotProps={props.slotProps}>
          {content}
        </SlotPrimitive>
      </ControlScopeContext>
    ) : (
      // The box has no place in the layout. On React Native it puts loose text into a `Text`.
      <Box as="span" style={{ display: "contents" }}>
        {content}
      </Box>
    );

  return wrappers.reduceRight<ReactElement>(
    (inside, wrapper) => cloneElement(wrapper, undefined, inside),
    trigger,
  );
}
