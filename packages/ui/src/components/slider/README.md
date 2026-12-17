# `Slider`

`Slider` renders a single-thumb continuous or stepped slider with optional tick marks, live value tooltips, custom formatters, keyboard stepping, and semantic tones. Exported from `@voloux/ui` and `@voloux/ui/selection`.

## Usage

```tsx
import { Slider } from "@voloux/ui/selection";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <Slider />
    </VolouxProvider>
  );
}
```

## Props

| Name               | Type                          | Default     | Description                                                              |
| ------------------ | ----------------------------- | ----------- | ------------------------------------------------------------------------ |
| `min`              | `number`                      | `0`         | Minimum allowed numeric value                                            |
| `max`              | `number`                      | `100`       | Maximum allowed numeric value                                            |
| `step`             | `number`                      | `undefined` | Numeric increment step for pointer and keyboard adjustments              |
| `value`            | `number`                      | Derived     | Controlled value of the component                                        |
| `defaultValue`     | `number`                      | `min`       | Initial value used in uncontrolled mode                                  |
| `onChange`         | `((value: number) => void)`   | `undefined` | Callback invoked whenever the active value changes                       |
| `disabled`         | `boolean`                     | `undefined` | Disables interaction and applies muted visual styling when `true`        |
| `showTicks`        | `boolean`                     | `undefined` | Controls visibility of the ticks                                         |
| `showValueTooltip` | `boolean`                     | `undefined` | Controls visibility of the value tooltip                                 |
| `formatValue`      | `((value: number) => string)` | `undefined` | Configures format value behavior                                         |
| `tone`             | `SemanticTone`                | `"brand"`   | Semantic color ramp applied to background, border, and foreground tokens |
| `ariaLabel`        | `string`                      | `"Slider"`  | Accessible label exposed to assistive technologies                       |
| `id`               | `string`                      | Derived     | Explicit element identifier used for label association and DOM targeting |
| `testId`           | `string`                      | `undefined` | Stable `data-testid` selector for automated tests                        |
| `style`            | `PrimitiveStyle`              | `undefined` | Inline style overrides merged onto the root element                      |
| `ref`              | `Ref<unknown>`                | `undefined` | Forwarded reference to the underlying host element                       |

_Source: `packages/ui/src/components/slider/types/slider_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `SliderModel` and behavior in `SliderController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.focusRing`, `config.typography.fontFamily`, `config.typography.roles`, `config.typography.weights` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="slider"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
