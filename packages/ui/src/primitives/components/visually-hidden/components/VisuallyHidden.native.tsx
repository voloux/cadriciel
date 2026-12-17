import { Text } from "react-native";

import type { ReactElement } from "react";

import type { VisuallyHiddenProps } from "../types/visually_hidden_props.js";

export function VisuallyHidden(props: VisuallyHiddenProps): ReactElement {
  return (
    <Text
      style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", opacity: 0 }}
      testID={props.testId}
    >
      {props.children}
    </Text>
  );
}
