# `InteractiveSurface`

`InteractiveSurface` renders a surface runtime component for `@voloux/ui`. Exported from `@voloux/ui/surface`.

## Usage

```tsx
import { VolouxProvider } from "@voloux/ui/surface";
import { InteractiveSurface } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <InteractiveSurface>Content</InteractiveSurface>
    </VolouxProvider>
  );
}
```

## Props

| Name                 | Type                                                                              | Default     | Description                                                                 |
| -------------------- | --------------------------------------------------------------------------------- | ----------- | --------------------------------------------------------------------------- |
| `tier`               | `SurfaceTier`                                                                     | `undefined` | Surface elevation tier controlling depth, translucency, and backdrop blur   |
| `emphasis`           | `SurfaceEmphasis`                                                                 | `undefined` | Surface emphasis tier controlling fill, border, and elevation weight        |
| `tone`               | `SemanticTone`                                                                    | `undefined` | Semantic color ramp applied to background, border, and foreground tokens    |
| `fill`               | `string`                                                                          | `undefined` | Color painted instead of the fill of the tier, with readable content        |
| `radius`             | `number`                                                                          | `undefined` | Corner radius override in pixels or radius token key                        |
| `padding`            | `number`                                                                          | `undefined` | Inner padding in pixels or spacing token key                                |
| `disabled`           | `boolean`                                                                         | `undefined` | Disables interaction and applies muted visual styling when `true`           |
| `accessibleDisabled` | `boolean`                                                                         | `undefined` | Keeps the disabled control focusable via `aria-disabled`                    |
| `loading`            | `boolean`                                                                         | `undefined` | Displays loading feedback and suppresses duplicate activation while pending |
| `selected`           | `boolean`                                                                         | `undefined` | Marks the element as actively selected                                      |
| `invalid`            | `boolean`                                                                         | `undefined` | Applies error tone styling and `aria-invalid` semantics                     |
| `distinct`           | `boolean`                                                                         | `undefined` | Keeps a neutral or brand soft fill visible on a surface of the same color   |
| `block`              | `boolean`                                                                         | `undefined` | Fills the container like a block element, and hugs the content in a row     |
| `tilt`               | `boolean`                                                                         | `undefined` | Tilts the surface towards the pointer when hover magnetism is on            |
| `sheen`              | `boolean`                                                                         | `undefined` | Sweeps a highlight across the surface on hover                              |
| `pointerAngle`       | `number`                                                                          | `undefined` | Fixes the light angle of pointer-reactive surfaces, in degrees              |
| `expandHitTarget`    | `boolean`                                                                         | `undefined` | Extends the press area to the configured touch target                       |
| `onPress`            | `(() => void)`                                                                    | `undefined` | Callback invoked on primary pointer click or keyboard activation            |
| `onHoverChange`      | `((hovered: boolean) => void)`                                                    | `undefined` | Callback invoked on hover change                                            |
| `onFocusChange`      | `((focused: boolean) => void)`                                                    | `undefined` | Callback invoked on focus change                                            |
| `accessibilityLabel` | `string`                                                                          | `undefined` | Configures accessibility label behavior                                     |
| `accessibilityRole`  | `\| "button" \| "link" \| "tab" \| "menuitem" \| "checkbox" \| "radio" \| "sw...` | `"button"`  | Configures accessibility role behavior                                      |
| `className`          | `string`                                                                          | `undefined` | Optional CSS class name forwarded on web renderers                          |
| `style`              | `CSSProperties \| Record<string, unknown>`                                        | `undefined` | Inline style overrides merged onto the root element                         |
| `id`                 | `string`                                                                          | `undefined` | Explicit element identifier used for label association and DOM targeting    |
| `testID`             | `string`                                                                          | `undefined` | Stable `data-testid` selector for automated tests                           |
| `ref`                | `Ref<unknown>`                                                                    | `undefined` | Forwarded reference to the underlying host element                          |
| `children`           | `ReactNode`                                                                       | `undefined` | Nested content rendered inside the component                                |

_Source: `packages/ui/src/surface/components/interactive-surface/types/interactive_surface_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `InteractiveSurfaceModel` and behavior in `InteractiveSurfaceController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction`, `config.interaction.focusRing`, `config.interaction.haptics`, `config.interaction.hover`, `config.interaction.press`, `config.motion` from the active `VolouxProvider` context.
- **Controls inside:** A press or a key on a link, button, or text box inside, or in a panel that one of them has opened, reaches only that control.
- **Keyboard focus:** A surface that is disabled while the keyboard is on it, such as a zoom button at its limit, keeps the focus: it is marked with `aria-disabled` and ignores all keys, and gets the native `disabled` once the focus leaves it.
- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
