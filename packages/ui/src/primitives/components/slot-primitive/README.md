# `SlotPrimitive`

`SlotPrimitive` renders a cross-platform low-level primitive for `@voloux/ui`. Exported from `@voloux/ui/primitives`.

## Usage

```tsx
import { SlotPrimitive } from "@voloux/ui/primitives";

export function Example() {
  return <SlotPrimitive>Content</SlotPrimitive>;
}
```

## Props

| Name        | Type                                | Default     | Description                                             |
| ----------- | ----------------------------------- | ----------- | ------------------------------------------------------- |
| `render`    | `SlotRenderProp`                    | `undefined` | Element or function that is drawn with the merged props |
| `children`  | `ReactNode`                         | `undefined` | Element that takes the props, or content for `render`   |
| `ref`       | `Ref<unknown>`                      | `undefined` | Forwarded reference to the underlying host element      |
| `slotProps` | `Readonly<Record<string, unknown>>` | `undefined` | Props, styles, and handlers to merge into the element   |

_Source: `packages/ui/src/primitives/components/slot-primitive/types/slot_primitive_props.ts`._

## Responsibilities

- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
