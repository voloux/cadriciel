# `RangeSlider`

`RangeSlider` renders a dual-thumb range slider with configurable step intervals, minimum thumb separation (minGap), value tooltips, and semantic color tones. Exported from `@voloux/ui` and `@voloux/ui/selection`.

## Usage

```tsx
import { RangeSlider } from "@voloux/ui/selection";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <RangeSlider />
    </VolouxProvider>
  );
}
```

## Props

| Name               | Type                                           | Default           | Description                                                              |
| ------------------ | ---------------------------------------------- | ----------------- | ------------------------------------------------------------------------ |
| `min`              | `number`                                       | `0`               | Minimum allowed numeric value                                            |
| `max`              | `number`                                       | `100`             | Maximum allowed numeric value                                            |
| `step`             | `number`                                       | `undefined`       | Numeric increment step for pointer and keyboard adjustments              |
| `minGap`           | `number`                                       | `0`               | Configures min gap behavior                                              |
| `value`            | `readonly [number, number]`                    | Derived           | Controlled value of the component                                        |
| `defaultValue`     | `readonly [number, number]`                    | `undefined`       | Initial value used in uncontrolled mode                                  |
| `onChange`         | `((value: readonly [number, number]) => void)` | `undefined`       | Callback invoked whenever the active value changes                       |
| `disabled`         | `boolean`                                      | `undefined`       | Disables interaction and applies muted visual styling when `true`        |
| `showValueTooltip` | `boolean`                                      | `undefined`       | Controls visibility of the value tooltip                                 |
| `formatValue`      | `((value: number) => string)`                  | `undefined`       | Configures format value behavior                                         |
| `tone`             | `SemanticTone`                                 | `"brand"`         | Semantic color ramp applied to background, border, and foreground tokens |
| `ariaLabel`        | `string`                                       | `"Range slider"`  | Accessible label exposed to assistive technologies                       |
| `ariaLabelStart`   | `string`                                       | `"Minimum value"` | Configures aria label start behavior                                     |
| `ariaLabelEnd`     | `string`                                       | `"Maximum value"` | Configures aria label end behavior                                       |
| `id`               | `string`                                       | Derived           | Explicit element identifier used for label association and DOM targeting |
| `testId`           | `string`                                       | `undefined`       | Stable `data-testid` selector for automated tests                        |
| `style`            | `PrimitiveStyle`                               | `undefined`       | Inline style overrides merged onto the root element                      |
| `ref`              | `Ref<unknown>`                                 | `undefined`       | Forwarded reference to the underlying host element                       |

_Source: `packages/ui/src/components/range-slider/types/range_slider_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `RangeSliderModel` and behavior in `RangeSliderController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.focusRing`, `config.typography.fontFamily`, `config.typography.roles`, `config.typography.weights` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="group"`, `role="slider"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
