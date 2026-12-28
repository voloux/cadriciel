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

| Name        | Type                             | Default                          | Description                                                                  |
| ----------- | -------------------------------- | -------------------------------- | ---------------------------------------------------------------------------- |
| `label`     | `string`                         | `undefined`                      | Visible text label associated with the control                               |
| `count`     | `number`                         | `undefined`                      | Number shown in the badge. Zero is hidden unless `showZero` is set           |
| `max`       | `number`                         | `99`                             | Maximum allowed numeric value                                                |
| `showZero`  | `boolean`                        | `undefined`                      | Shows the badge when `count` is `0`                                          |
| `dot`       | `boolean`                        | `undefined`                      | Shows a plain dot instead of text. It is filled unless `emphasis` is passed  |
| `pulse`     | `boolean`                        | `undefined`                      | Adds a pulsing ring around a dot                                             |
| `tone`      | `SemanticTone`                   | `"brand"`                        | Semantic color ramp applied to background, border, and foreground tokens     |
| `emphasis`  | `SurfaceEmphasis`                | `config.defaults.badge.emphasis` | Surface emphasis tier controlling fill, border, and elevation weight         |
| `shape`     | `"pill" \| "rounded" \| "sharp"` | `config.defaults.badge.shape`    | Corner geometry override (`rounded`, `pill`, or `sharp`)                     |
| `children`  | `ReactNode`                      | `undefined`                      | Element the badge is attached to, or the text of a standalone badge          |
| `ariaLabel` | `string`                         | `undefined`                      | Announced instead of the visible content. Set it on dots, which have no text |
| `id`        | `string`                         | `undefined`                      | Explicit element identifier used for label association and DOM targeting     |
| `testId`    | `string`                         | `undefined`                      | Stable `data-testid` selector for automated tests                            |
| `style`     | `PrimitiveStyle`                 | `undefined`                      | Inline style overrides merged onto the root element                          |

_Source: `packages/ui/src/components/badge/types/badge_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `BadgeModel` and behavior in `BadgeController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.badge`, `config.motion.pauseOffscreenAnimations`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.roles`, `config.typography.uiTransform` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
