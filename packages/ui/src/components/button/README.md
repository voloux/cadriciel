# `Button`

`Button` renders a primary interactive action trigger supporting five emphasis tiers, eight semantic tones, icon slots, and keyboard accessibility. It includes cursor-origin press ripples, magnetic pointer pull, hover sheen, and loading or success states. Exported from `@voloux/ui` and `@voloux/ui/actions`.

## Usage

```tsx
import { Button } from "@voloux/ui/actions";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <Button>Content</Button>
    </VolouxProvider>
  );
}
```

## Props

| Name                    | Type                                                             | Default                           | Description                                                                   |
| ----------------------- | ---------------------------------------------------------------- | --------------------------------- | ----------------------------------------------------------------------------- |
| `emphasis`              | `SurfaceEmphasis`                                                | `config.defaults.button.emphasis` | Surface emphasis tier controlling fill, border, and elevation weight          |
| `tone`                  | `SemanticTone`                                                   | Derived                           | Semantic color ramp applied to background, border, and foreground tokens      |
| `size`                  | `ButtonSize`                                                     | Derived                           | Control sizing step scaled by active geometry density                         |
| `shape`                 | `"rounded" \| "pill" \| "sharp"`                                 | `config.defaults.button.shape`    | Corner geometry override (`rounded`, `pill`, or `sharp`)                      |
| `leadingIcon`           | `ReactNode`                                                      | `undefined`                       | Icon node rendered before the primary label                                   |
| `trailingIcon`          | `ReactNode`                                                      | `undefined`                       | Icon node rendered after the primary label                                    |
| `fullWidth`             | `boolean`                                                        | `undefined`                       | Stretches the control to fill the inline width of its container               |
| `loading`               | `boolean`                                                        | `undefined`                       | Displays loading feedback and suppresses duplicate activation while pending   |
| `success`               | `boolean`                                                        | `undefined`                       | Configures success behavior                                                   |
| `sheen`                 | `boolean`                                                        | `undefined`                       | Enables pointer-reactive specular sheen highlight on hover                    |
| `disabled`              | `boolean`                                                        | `undefined`                       | Disables interaction and applies muted visual styling when `true`             |
| `accessibleDisabled`    | `boolean`                                                        | `undefined`                       | Keeps the disabled control focusable via `aria-disabled`                      |
| `focusableWhenDisabled` | `boolean`                                                        | `undefined`                       | Retains keyboard tab focus using `aria-disabled` instead of native `disabled` |
| `onPress`               | `(() => void)`                                                   | `undefined`                       | Callback invoked on primary pointer click or keyboard activation              |
| `type`                  | `"button" \| "submit" \| "reset"`                                | `"button"`                        | Native button or input type attribute                                         |
| `ariaLabel`             | `string`                                                         | `undefined`                       | Accessible label exposed to assistive technologies                            |
| `ariaPressed`           | `boolean \| "mixed"`                                             | `undefined`                       | Pressed state announced for toggle buttons                                    |
| `ariaExpanded`          | `boolean`                                                        | `undefined`                       | Expanded state announced for disclosure triggers                              |
| `ariaControls`          | `string`                                                         | `undefined`                       | Identifier of the element controlled by this trigger                          |
| `ariaHasPopup`          | `boolean \| "menu" \| "listbox" \| "tree" \| "grid" \| "dialog"` | `undefined`                       | Popup type announced for menu, listbox, or dialog triggers                    |
| `ariaDescribedBy`       | `string`                                                         | `undefined`                       | Identifier of the element that describes this control                         |
| `id`                    | `string`                                                         | `undefined`                       | Explicit element identifier used for label association and DOM targeting      |
| `testId`                | `string`                                                         | `undefined`                       | Stable `data-testid` selector for automated tests                             |
| `style`                 | `PrimitiveStyle`                                                 | `undefined`                       | Inline style overrides merged onto the root element                           |
| `ref`                   | `Ref<unknown>`                                                   | `undefined`                       | Forwarded reference to the underlying host element                            |
| `children`              | `ReactNode`                                                      | `undefined`                       | Nested content rendered inside the component                                  |

_Source: `packages/ui/src/components/button/types/button_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `ButtonModel`, behavior in `ButtonController`, and style resolution in `ButtonMetricsStyleResolver`, `ButtonTextStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.button`, `config.defaults.tokens`, `config.geometry.opticalIconPadding`, `config.interaction.focusRing`, `config.interaction.haptics`, `config.interaction.hover` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
