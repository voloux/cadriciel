# `ProgressBar`

`ProgressBar` renders a linear progress indicator supporting determinate values, secondary buffer tracks, segmented steps, and indeterminate animation. Exported from `@voloux/ui` and `@voloux/ui/feedback`.

## Usage

```tsx
import { ProgressBar } from "@voloux/ui/feedback";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <ProgressBar />
    </VolouxProvider>
  );
}
```

## Props

| Name            | Type                   | Default       | Description                                                              |
| --------------- | ---------------------- | ------------- | ------------------------------------------------------------------------ |
| `value`         | `number`               | `undefined`   | Controlled value of the component                                        |
| `bufferValue`   | `number`               | `undefined`   | Configures buffer value behavior                                         |
| `indeterminate` | `boolean`              | `undefined`   | Configures indeterminate behavior                                        |
| `animated`      | `boolean`              | `undefined`   | Configures animated behavior                                             |
| `segments`      | `number`               | `undefined`   | Configures segments behavior                                             |
| `showLabel`     | `boolean`              | `undefined`   | Controls visibility of the label                                         |
| `label`         | `string`               | `percentText` | Visible text label associated with the control                           |
| `tone`          | `SemanticTone`         | `"brand"`     | Semantic color ramp applied to background, border, and foreground tokens |
| `size`          | `"sm" \| "md" \| "lg"` | `"md"`        | Control sizing step scaled by active geometry density                    |
| `ariaLabel`     | `string`               | Derived       | Accessible label exposed to assistive technologies                       |
| `ariaValueText` | `string`               | `undefined`   | Configures aria value text behavior                                      |
| `id`            | `string`               | `undefined`   | Explicit element identifier used for label association and DOM targeting |
| `testId`        | `string`               | `undefined`   | Stable `data-testid` selector for automated tests                        |
| `style`         | `PrimitiveStyle`       | `undefined`   | Inline style overrides merged onto the root element                      |

_Source: `packages/ui/src/components/progress-bar/types/progress_bar_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `ProgressBarModel` and behavior in `ProgressBarController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.motion.pauseOffscreenAnimations`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.roles`, `config.typography.weights` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="progressbar"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
