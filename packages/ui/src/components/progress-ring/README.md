# `ProgressRing`

`ProgressRing` renders a circular `SVG` progress gauge with smooth stroke-dashoffset arc transitions, rolling numeric percentage labels, custom diameters and stroke widths, and indeterminate spinning. Exported from `@voloux/ui` and `@voloux/ui/feedback`.

## Usage

```tsx
import { ProgressRing } from "@voloux/ui/feedback";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <ProgressRing />
    </VolouxProvider>
  );
}
```

## Props

| Name            | Type             | Default      | Description                                                              |
| --------------- | ---------------- | ------------ | ------------------------------------------------------------------------ |
| `value`         | `number`         | `undefined`  | Controlled value of the component                                        |
| `size`          | `number`         | `undefined`  | Control sizing step scaled by active geometry density                    |
| `strokeWidth`   | `number`         | `undefined`  | Configures stroke width behavior                                         |
| `indeterminate` | `boolean`        | `undefined`  | Configures indeterminate behavior                                        |
| `tone`          | `SemanticTone`   | `"brand"`    | Semantic color ramp applied to background, border, and foreground tokens |
| `label`         | `ReactNode`      | `undefined`  | Visible text label associated with the control                           |
| `showLabel`     | `boolean`        | `undefined`  | Controls visibility of the label                                         |
| `ariaLabel`     | `string`         | `"Progress"` | Accessible label exposed to assistive technologies                       |
| `ariaValueText` | `string`         | `undefined`  | Configures aria value text behavior                                      |
| `id`            | `string`         | `undefined`  | Explicit element identifier used for label association and DOM targeting |
| `testId`        | `string`         | `undefined`  | Stable `data-testid` selector for automated tests                        |
| `style`         | `PrimitiveStyle` | `undefined`  | Inline style overrides merged onto the root element                      |

_Source: `packages/ui/src/components/progress-ring/types/progress_ring_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `ProgressRingModel` and behavior in `ProgressRingController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.icons.lineCap`, `config.motion.pauseOffscreenAnimations`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.roles`, `config.typography.weights` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="progressbar"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
