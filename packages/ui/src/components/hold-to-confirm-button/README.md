# `HoldToConfirmButton`

`HoldToConfirmButton` renders a destructive-action safeguard button requiring a sustained pointer or keyboard hold with live linear or radial progress feedback before confirming. Exported from `@voloux/ui` and `@voloux/ui/actions`.

## Usage

```tsx
import { HoldToConfirmButton } from "@voloux/ui/actions";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <HoldToConfirmButton onConfirm={() => {}}>Content</HoldToConfirmButton>
    </VolouxProvider>
  );
}
```

## Props

| Name               | Type                           | Default                           | Description                                                              |
| ------------------ | ------------------------------ | --------------------------------- | ------------------------------------------------------------------------ |
| `durationMs`       | `number`                       | Derived                           | Configures duration ms behavior                                          |
| `progressStyle`    | `HoldProgressStyle`            | `"linear"`                        | Configures progress style behavior                                       |
| `onConfirm`        | `() => void`                   | Required                          | Callback invoked when the confirmation action completes                  |
| `onCancel`         | `(() => void)`                 | `undefined`                       | Callback invoked when the action is canceled                             |
| `onProgressChange` | `((progress: number) => void)` | `undefined`                       | Callback invoked on progress change                                      |
| `tone`             | `SemanticTone`                 | `"danger"`                        | Semantic color ramp applied to background, border, and foreground tokens |
| `emphasis`         | `SurfaceEmphasis`              | `config.defaults.button.emphasis` | Surface emphasis tier controlling fill, border, and elevation weight     |
| `size`             | `ButtonSize`                   | `"md"`                            | Control sizing step scaled by active geometry density                    |
| `disabled`         | `boolean`                      | `undefined`                       | Disables interaction and applies muted visual styling when `true`        |
| `confirmedLabel`   | `string`                       | `undefined`                       | Configures confirmed label behavior                                      |
| `ariaLabel`        | `string`                       | `undefined`                       | Accessible label exposed to assistive technologies                       |
| `id`               | `string`                       | `undefined`                       | Explicit element identifier used for label association and DOM targeting |
| `testId`           | `string`                       | `undefined`                       | Stable `data-testid` selector for automated tests                        |
| `style`            | `PrimitiveStyle`               | `undefined`                       | Inline style overrides merged onto the root element                      |
| `ref`              | `Ref<unknown>`                 | `undefined`                       | Forwarded reference to the underlying host element                       |
| `children`         | `ReactNode`                    | `undefined`                       | Nested content rendered inside the component                             |

_Source: `packages/ui/src/components/hold-to-confirm-button/types/hold_to_confirm_button_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `HoldToConfirmButtonModel` and behavior in `HoldToConfirmButtonController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.button`, `config.interaction.focusRing`, `config.interaction.haptics`, `config.interaction.hover`, `config.interaction.press`, `config.layout.direction` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
