# `ScrimCutout`

`ScrimCutout` renders a cross-platform low-level primitive for `@voloux/ui`. It dims its container except for an opening, such as the crop area of an image or the target of a tour. Exported from `@voloux/ui/primitives`.

## Usage

```tsx
import { Box, ScrimCutout } from "@voloux/ui/primitives";

export function Example() {
  return (
    <Box style={{ position: "relative", height: 200, overflow: "hidden" }}>
      <ScrimCutout
        color="rgba(15, 23, 42, 0.5)"
        style={{ top: 40, left: 40, width: 120, height: 120, borderRadius: 12 }}
      />
    </Box>
  );
}
```

## Props

| Name       | Type             | Default     | Description                                                                                                   |
| ---------- | ---------------- | ----------- | ------------------------------------------------------------------------------------------------------------- |
| `color`    | `string`         | Required    | The color of everything around the opening                                                                    |
| `style`    | `PrimitiveStyle` | Required    | Place, size, corners, and border of the opening. Give offsets, sizes, and `borderRadius` as numbers of pixels |
| `ref`      | `Ref<unknown>`   | `undefined` | Forwarded reference to the element of the opening                                                             |
| `testId`   | `string`         | `undefined` | Stable `data-testid` selector for automated tests                                                             |
| `children` | `ReactNode`      | `undefined` | Content of the opening, such as handles at its corners                                                        |

_Source: `packages/ui/src/primitives/components/scrim-cutout/types/scrim_cutout_props.ts`._

## Responsibilities

- **Layout:** Fills its container, which has to be positioned and to clip what leaves it (`overflow: "hidden"`), unless it is as large as the window.
- **Accessibility and keyboard support:** The dimmed part is a drawing. It has no meaning for assistive technology, and presses go to what is under it.
- **Cross-platform delivery:** Uses a shadow on the web, where the opening can move with a transition. React Native draws a path through the `VectorRendererAdapter`, because a shadow of that size would not fit into the memory of a phone.
