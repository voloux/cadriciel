import { useCallback, useState } from "react";
import { View } from "react-native";

import type { ReactElement, ReactNode } from "react";
import type { LayoutChangeEvent } from "react-native";

/** Draws something as large as the container, whose size is only known after the layout. */
export function FillingVector(props: {
  readonly renderVector: (width: number, height: number) => ReactNode;
}): ReactElement {
  const [size, setSize] = useState<{ readonly width: number; readonly height: number } | null>(
    null,
  );
  const handleLayout = useCallback((event: LayoutChangeEvent): void => {
    const { width, height } = event.nativeEvent.layout;
    setSize((last) => (last?.width === width && last.height === height ? last : { width, height }));
  }, []);
  return (
    <View
      onLayout={handleLayout}
      pointerEvents="none"
      style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
    >
      {size === null ? null : props.renderVector(size.width, size.height)}
    </View>
  );
}
