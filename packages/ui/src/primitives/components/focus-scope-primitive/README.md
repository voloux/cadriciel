# `FocusScopePrimitive`

`FocusScopePrimitive` renders a cross-platform low-level primitive for `@voloux/ui`. Exported from `@voloux/ui/primitives`.

## Usage

```tsx
import { FocusScopePrimitive } from "@voloux/ui/primitives";

export function Example() {
  return <FocusScopePrimitive>Content</FocusScopePrimitive>;
}
```

## Props

| Name                | Type                 | Default     | Description                                                                                                                                                 |
| ------------------- | -------------------- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `trapped`           | `boolean`            | `undefined` | Configures trapped behavior                                                                                                                                 |
| `autoFocus`         | `boolean`            | `undefined` | Configures auto focus behavior                                                                                                                              |
| `restoreFocus`      | `boolean`            | `undefined` | Configures restore focus behavior                                                                                                                           |
| `initialFocusRef`   | `RefObject<unknown>` | `undefined` | Reference receiving focus immediately after the overlay opens                                                                                               |
| `finalFocusRef`     | `RefObject<unknown>` | `undefined` | Reference receiving focus restoration after the overlay closes                                                                                              |
| `isolateBackground` | `boolean`            | `undefined` | When `trapped` is true, marks background document siblings `inert` (with `aria-hidden="true"` fallback) while the modal scope is active. Defaults to `true` |
| `style`             | `PrimitiveStyle`     | `undefined` | Inline style overrides merged onto the root element                                                                                                         |
| `testId`            | `string`             | `undefined` | Stable `data-testid` selector for automated tests                                                                                                           |
| `onEscapeKeyDown`   | `(() => void)`       | `undefined` | Callback invoked on escape key down                                                                                                                         |
| `children`          | `ReactNode`          | `undefined` | Nested content rendered inside the component                                                                                                                |

_Source: `packages/ui/src/primitives/components/focus-scope-primitive/types/focus_scope_primitive_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `FocusScopePrimitiveModel` and behavior in `FocusScopePrimitiveController` under unidirectional `MVC` layer rules.
- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
