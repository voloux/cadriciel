# `Badge`

`Badge` renders a compact status pill, numeric counter, or presence dot that renders standalone or anchored to a wrapped element. Exported from `@voloux/ui` and `@voloux/ui/feedback`.

## Usage

```tsx
import { Badge } from "@voloux/ui/feedback";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <Badge>Content</Badge>
    </VolouxProvider>
  );
}
```

## Props

| Name        | Type                             | Default                          | Description                                                              |
| ----------- | -------------------------------- | -------------------------------- | ------------------------------------------------------------------------ |
| `label`     | `string`                         | `undefined`                      | Visible text label associated with the control                           |
| `count`     | `number`                         | `undefined`                      | Configures count behavior                                                |
| `max`       | `number`                         | `99`                             | Maximum allowed numeric value                                            |
| `showZero`  | `boolean`                        | `undefined`                      | Controls visibility of the zero                                          |
| `dot`       | `boolean`                        | `undefined`                      | Configures dot behavior                                                  |
| `pulse`     | `boolean`                        | `undefined`                      | Configures pulse behavior                                                |
| `tone`      | `SemanticTone`                   | `"brand"`                        | Semantic color ramp applied to background, border, and foreground tokens |
| `emphasis`  | `SurfaceEmphasis`                | `config.defaults.badge.emphasis` | Surface emphasis tier controlling fill, border, and elevation weight     |
| `shape`     | `"pill" \| "rounded" \| "sharp"` | `config.defaults.badge.shape`    | Corner geometry override (`rounded`, `pill`, or `sharp`)                 |
| `children`  | `ReactNode`                      | `undefined`                      | Nested content rendered inside the component                             |
| `ariaLabel` | `string`                         | `undefined`                      | Accessible label exposed to assistive technologies                       |
| `id`        | `string`                         | `undefined`                      | Explicit element identifier used for label association and DOM targeting |
| `testId`    | `string`                         | `undefined`                      | Stable `data-testid` selector for automated tests                        |
| `style`     | `PrimitiveStyle`                 | `undefined`                      | Inline style overrides merged onto the root element                      |

_Source: `packages/ui/src/components/badge/types/badge_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `BadgeModel` and behavior in `BadgeController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.badge`, `config.motion.pauseOffscreenAnimations`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.roles`, `config.typography.uiTransform` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
