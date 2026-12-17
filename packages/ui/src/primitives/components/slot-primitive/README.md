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

| Name        | Type                                | Default     | Description                                        |
| ----------- | ----------------------------------- | ----------- | -------------------------------------------------- |
| `render`    | `SlotRenderProp`                    | `undefined` | Configures render behavior                         |
| `children`  | `ReactNode`                         | `undefined` | Nested content rendered inside the component       |
| `ref`       | `Ref<unknown>`                      | `undefined` | Forwarded reference to the underlying host element |
| `slotProps` | `Readonly<Record<string, unknown>>` | `undefined` | Configures slot props behavior                     |

_Source: `packages/ui/src/primitives/components/slot-primitive/types/slot_primitive_props.ts`._

## Responsibilities

- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
