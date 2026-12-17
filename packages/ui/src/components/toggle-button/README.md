# `ToggleButton`

`ToggleButton` renders a stateful two-position button that toggles an `aria-pressed` boolean state for toolbars, filters, and persistent mode controls. Exported from `@voloux/ui` and `@voloux/ui/actions`.

## Usage

```tsx
import { ToggleButton } from "@voloux/ui/actions";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <ToggleButton>Content</ToggleButton>
    </VolouxProvider>
  );
}
```

## Props

| Name                 | Type                             | Default                         | Description                                                              |
| -------------------- | -------------------------------- | ------------------------------- | ------------------------------------------------------------------------ |
| `pressed`            | `boolean`                        | `props.defaultPressed === true` | Configures pressed behavior                                              |
| `defaultPressed`     | `boolean`                        | `undefined`                     | Initial uncontrolled pressed                                             |
| `onPressedChange`    | `((pressed: boolean) => void)`   | `undefined`                     | Callback invoked on pressed change                                       |
| `ariaPressed`        | `boolean \| "mixed"`             | `isPressed`                     | Pressed state announced for toggle buttons                               |
| `tone`               | `SemanticTone`                   | Derived                         | Semantic color ramp applied to background, border, and foreground tokens |
| `emphasis`           | `SurfaceEmphasis`                | Derived                         | Surface emphasis tier controlling fill, border, and elevation weight     |
| `size`               | `ButtonSize`                     | Derived                         | Control sizing step scaled by active geometry density                    |
| `shape`              | `"rounded" \| "pill" \| "sharp"` | `config.defaults.button.shape`  | Corner geometry override (`rounded`, `pill`, or `sharp`)                 |
| `disabled`           | `boolean`                        | `undefined`                     | Disables interaction and applies muted visual styling when `true`        |
| `accessibleDisabled` | `boolean`                        | `undefined`                     | Keeps the disabled control focusable via `aria-disabled`                 |
| `leadingIcon`        | `ReactNode`                      | `undefined`                     | Icon node rendered before the primary label                              |
| `trailingIcon`       | `ReactNode`                      | `undefined`                     | Icon node rendered after the primary label                               |
| `ariaLabel`          | `string`                         | `undefined`                     | Accessible label exposed to assistive technologies                       |
| `id`                 | `string`                         | `undefined`                     | Explicit element identifier used for label association and DOM targeting |
| `testId`             | `string`                         | `undefined`                     | Stable `data-testid` selector for automated tests                        |
| `style`              | `PrimitiveStyle`                 | `undefined`                     | Inline style overrides merged onto the root element                      |
| `ref`                | `Ref<unknown>`                   | `undefined`                     | Forwarded reference to the underlying host element                       |
| `children`           | `ReactNode`                      | `undefined`                     | Nested content rendered inside the component                             |

_Source: `packages/ui/src/components/toggle-button/types/toggle_button_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `ToggleButtonModel` and behavior in `ToggleButtonController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.button`, `config.defaults.tokens`, `config.geometry.opticalIconPadding`, `config.interaction.focusRing`, `config.interaction.haptics`, `config.interaction.hover` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
