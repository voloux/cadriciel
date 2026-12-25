import { ScrollView } from "react-native";

import { useNativeScrollArea } from "@voloux/ui/core";

import type { ReactElement, ReactNode } from "react";
import type { ViewStyle } from "react-native";

import type { NativeScrollAxis } from "@voloux/ui/core";

/** Scrolls the content of a box whose style lets it scroll. */
export function NativeScrollArea(props: {
  readonly axis: NativeScrollAxis;
  readonly children: ReactNode;
  readonly contentStyle: ViewStyle | undefined;
  readonly showsIndicator: boolean;
  readonly style: ViewStyle | undefined;
}): ReactElement {
  const area = useNativeScrollArea(props.axis);
  return (
    <ScrollView
      alwaysBounceHorizontal={false}
      alwaysBounceVertical={false}
      contentContainerStyle={props.contentStyle}
      horizontal={props.axis === "horizontal"}
      keyboardShouldPersistTaps="handled"
      nestedScrollEnabled
      scrollEnabled={area.scrollEnabled}
      scrollEventThrottle={16}
      showsHorizontalScrollIndicator={props.showsIndicator}
      showsVerticalScrollIndicator={props.showsIndicator}
      style={props.style}
      {...area.handlers}
    >
      {props.children}
    </ScrollView>
  );
}
