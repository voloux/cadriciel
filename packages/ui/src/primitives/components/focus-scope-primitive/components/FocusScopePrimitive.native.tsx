import { useEffect } from "react";
import { BackHandler } from "react-native";

import { Box } from "../../box/components/Box.native.js";

import type { ReactElement } from "react";

import type { FocusScopePrimitiveProps } from "../types/focus_scope_primitive_props.js";

export function FocusScopePrimitive(props: FocusScopePrimitiveProps): ReactElement {
  const { trapped, style, testId, onEscapeKeyDown, children } = props;

  useEffect(() => {
    if (onEscapeKeyDown === undefined) {
      return undefined;
    }

    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      onEscapeKeyDown();
      return true;
    });

    return (): void => {
      subscription.remove();
    };
  }, [onEscapeKeyDown]);

  return (
    <Box ariaModal={trapped === true} style={style} testId={testId}>
      {children}
    </Box>
  );
}
