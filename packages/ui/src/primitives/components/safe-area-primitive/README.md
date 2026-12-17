# `SafeAreaPrimitive`

`SafeAreaPrimitive` renders a cross-platform low-level primitive for `@voloux/ui`. Exported from `@voloux/ui/primitives`.

## Usage

```tsx
import { SafeAreaPrimitive } from "@voloux/ui/primitives";

export function Example() {
  return <SafeAreaPrimitive>Content</SafeAreaPrimitive>;
}
```

## Props

| Name       | Type                      | Default     | Description                                         |
| ---------- | ------------------------- | ----------- | --------------------------------------------------- |
| `edges`    | `readonly SafeAreaEdge[]` | `undefined` | Configures edges behavior                           |
| `style`    | `PrimitiveStyle`          | `undefined` | Inline style overrides merged onto the root element |
| `testId`   | `string`                  | `undefined` | Stable `data-testid` selector for automated tests   |
| `children` | `ReactNode`               | `undefined` | Nested content rendered inside the component        |

_Source: `packages/ui/src/primitives/components/safe-area-primitive/types/safe_area_primitive_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `SafeAreaPrimitiveModel` and behavior in `SafeAreaPrimitiveController` under unidirectional `MVC` layer rules.
- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
