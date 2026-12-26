# `ColorPicker`

`ColorPicker` renders a `OKLCH`-backed color picker with 2D chroma/lightness plane, hue slider, optional alpha channel (8-digit hex), one-click Copy Hex button, curated swatches, and `WCAG` contrast checking. Exported from `@voloux/ui` and `@voloux/ui/selection`.

## Usage

```tsx
import { ColorPicker } from "@voloux/ui/selection";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <ColorPicker />
    </VolouxProvider>
  );
}
```

## Props

| Name                 | Type                      | Default                          | Description                                                              |
| -------------------- | ------------------------- | -------------------------------- | ------------------------------------------------------------------------ |
| `value`              | `string`                  | `initialHex`                     | Controlled value of the component                                        |
| `defaultValue`       | `string`                  | `schemeTokens.ramps.brand.step9` | Initial value used in uncontrolled mode                                  |
| `onChange`           | `((hex: string) => void)` | `undefined`                      | Callback invoked whenever the active value changes                       |
| `swatches`           | `readonly string[]`       | `defaultColorSwatches`           | Configures swatches behavior                                             |
| `contrastBackground` | `string`                  | `schemeTokens.canvas`            | Configures contrast background behavior                                  |
| `showAlpha`          | `boolean`                 | `undefined`                      | Controls visibility of the alpha                                         |
| `disabled`           | `boolean`                 | `undefined`                      | Disables interaction and applies muted visual styling when `true`        |
| `ariaLabel`          | `string`                  | `"Color picker"`                 | Accessible label exposed to assistive technologies                       |
| `id`                 | `string`                  | `undefined`                      | Explicit element identifier used for label association and DOM targeting |
| `testId`             | `string`                  | `undefined`                      | Stable `data-testid` selector for automated tests                        |
| `style`              | `PrimitiveStyle`          | `undefined`                      | Inline style overrides merged onto the root element                      |
| `ref`                | `Ref<unknown>`            | `undefined`                      | Forwarded reference to the underlying host element                       |

_Source: `packages/ui/src/components/color-picker/types/color_picker_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `ColorPickerModel` and behavior in `ColorPickerController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.color.contrast`, `config.defaults.input`, `config.interaction.focusRing`, `config.typography.fontFamily`, `config.typography.roles`, `config.typography.weights` from the active `VolouxProvider` context.
- **Choosing colors:** Every slider keeps its place while the color passes grey, white, or black, which tell no hue, and the chroma slider returns to the chosen strength once a hue can show it again. The hue of a grey can be chosen in advance. `onChange` reports a color only when it differs from the one before.
- **Notations:** `value`, `defaultValue`, and the text box take hex colors with or without `#`, `rgb()`, `hsl()`, and `oklch()`. Colors are reported as lower-case hex with six digits, or eight when they are translucent. Without `showAlpha`, a typed color is taken without its alpha. An empty or unknown `value` shows the default color.
- **Accessibility and keyboard support:** Automatically exposes `role="group"`, `role="slider"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
