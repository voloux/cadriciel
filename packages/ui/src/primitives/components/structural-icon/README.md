# `StructuralIcon`

`StructuralIcon` renders a cross-platform low-level primitive for `@voloux/ui`. Exported from `@voloux/ui/primitives`.

## Usage

```tsx
import { StructuralIcon } from "@voloux/ui/primitives";

export function Example() {
  return <StructuralIcon name="check-circle" />;
}
```

## Props

| Name          | Type                  | Default                                  | Description                                           |
| ------------- | --------------------- | ---------------------------------------- | ----------------------------------------------------- |
| `name`        | `StructuralIconName`  | Required                                 | Form field or icon identifier name                    |
| `size`        | `number`              | `resolvedDefaultSize`                    | Control sizing step scaled by active geometry density |
| `color`       | `string`              | `StructuralIconController.DEFAULT_COLOR` | Configures color behavior                             |
| `strokeWidth` | `number`              | `undefined`                              | Configures stroke width behavior                      |
| `lineCap`     | `"round" \| "square"` | Derived                                  | Configures line cap behavior                          |
| `ariaLabel`   | `string`              | `undefined`                              | Accessible label exposed to assistive technologies    |
| `testId`      | `string`              | `undefined`                              | Stable `data-testid` selector for automated tests     |
| `style`       | `PrimitiveStyle`      | `undefined`                              | Inline style overrides merged onto the root element   |

_Source: `packages/ui/src/primitives/components/structural-icon/types/structural_icon_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `StructuralIconModel` and behavior in `StructuralIconController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.icons` from the active `VolouxProvider` context.
- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
