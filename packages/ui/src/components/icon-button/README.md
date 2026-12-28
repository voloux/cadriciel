# `IconButton`

`IconButton` renders a compact square icon-only action button enforcing accessible labeling, supporting circle, squircle, and rounded geometries, active states, and tooltips. Exported from `@voloux/ui` and `@voloux/ui/actions`.

## Usage

```tsx
import { IconButton } from "@voloux/ui/actions";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <IconButton ariaLabel="Example label" icon="plus" />
    </VolouxProvider>
  );
}
```

## Props

| Name                    | Type                              | Default                           | Description                                                                   |
| ----------------------- | --------------------------------- | --------------------------------- | ----------------------------------------------------------------------------- |
| `ariaLabel`             | `string`                          | Required                          | Accessible label exposed to assistive technologies                            |
| `icon`                  | `ReactNode`                       | Required                          | Icon name or custom node displayed inside the control                         |
| `activeIcon`            | `ReactNode`                       | `undefined`                       | Configures active icon behavior                                               |
| `active`                | `boolean`                         | `undefined`                       | Configures active behavior                                                    |
| `size`                  | `ButtonSize`                      | Derived                           | Control sizing step scaled by active geometry density                         |
| `emphasis`              | `SurfaceEmphasis`                 | `config.defaults.button.emphasis` | Surface emphasis tier controlling fill, border, and elevation weight          |
| `tone`                  | `SemanticTone`                    | Derived                           | Semantic color ramp applied to background, border, and foreground tokens      |
| `shape`                 | `IconButtonShape`                 | `"rounded"`                       | Corner geometry override (`rounded`, `pill`, or `sharp`)                      |
| `tooltip`               | `string`                          | `undefined`                       | Configures tooltip behavior                                                   |
| `disabled`              | `boolean`                         | `undefined`                       | Disables interaction and applies muted visual styling when `true`             |
| `accessibleDisabled`    | `boolean`                         | `undefined`                       | Keeps the disabled control focusable via `aria-disabled`                      |
| `focusableWhenDisabled` | `boolean`                         | `undefined`                       | Retains keyboard tab focus using `aria-disabled` instead of native `disabled` |
| `loading`               | `boolean`                         | `undefined`                       | Displays loading feedback and suppresses duplicate activation while pending   |
| `onPress`               | `(() => void)`                    | `undefined`                       | Callback invoked on primary pointer click or keyboard activation              |
| `type`                  | `"button" \| "submit" \| "reset"` | `"button"`                        | Native button or input type attribute                                         |
| `id`                    | `string`                          | `undefined`                       | Explicit element identifier used for label association and DOM targeting      |
| `testId`                | `string`                          | `undefined`                       | Stable `data-testid` selector for automated tests                             |
| `style`                 | `PrimitiveStyle`                  | `undefined`                       | Inline style overrides merged onto the root element                           |
| `ref`                   | `Ref<unknown>`                    | `undefined`                       | Forwarded reference to the underlying host element                            |

_Source: `packages/ui/src/components/icon-button/types/icon_button_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `IconButtonModel`, behavior in `IconButtonController`, and style resolution in `IconButtonRadiusStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.button`, `config.defaults.tokens`, `config.geometry.borderRadiusCap`, `config.geometry.touchTargetMin`, `config.interaction.focusRing`, `config.interaction.haptics` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="tooltip"`. The `tooltip` opens on hovering and with the focus of the keyboard. A press or Escape closes it, and a new text, such as "Copied", shows it again.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
