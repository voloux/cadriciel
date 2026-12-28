# `ContentLayout`

`ContentLayout` lays out the content of a container as its web style asks for on React Native, where styles do not cascade and a `View` only knows flex boxes. On the web it returns its children. Exported from `@voloux/ui/surface`.

`Box`, `PressablePrimitive`, `ScrollViewPrimitive`, and `SurfaceFrame` already contain one. Use it around the content of a component that draws a React Native `View` itself.

## Usage

```tsx
import { View } from "react-native";

import { NativeStyleNormalizer } from "@voloux/ui/core";
import { ContentLayout } from "@voloux/ui/surface";

const style = { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, color: "#122645" };

export function Example() {
  return (
    <View style={NativeStyleNormalizer.normalize(style).viewStyle}>
      <ContentLayout style={style}>Any text, and any component</ContentLayout>
    </View>
  );
}
```

## Props

| Name           | Type                       | Default     | Description                                                                                    |
| -------------- | -------------------------- | ----------- | ---------------------------------------------------------------------------------------------- |
| `children`     | `ReactNode`                | `undefined` | Nested content rendered inside the component                                                   |
| `style`        | `object`                   | `undefined` | The web style of the container around the content, as given to `Box` or `SurfaceFrame`         |
| `isScrollView` | `boolean`                  | `undefined` | Tells that the container scrolls by itself, so that its content is not put into a `ScrollView` |
| `dir`          | `"ltr" \| "rtl" \| "auto"` | `undefined` | The writing direction of the container, if it has one of its own                               |

_Source: `packages/ui/src/surface/components/content-layout/types/content_layout_props.ts`._

## Responsibilities

- **Text:** Hands the text style of the container down to all text inside, and puts loose text into a `Text`, without which React Native crashes.
- **Grids:** Gives the items of a CSS grid their columns, and the items of a row the same height.
- **Scrolling:** Puts content that may scroll into a `ScrollView`, which keeps still while a control inside is dragged.
- **Sizes:** Tells nested styles how the container places and sizes its items through `NativeFlowContext`, on which `flex: 1` and percentages depend.
- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
