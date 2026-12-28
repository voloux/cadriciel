# `Spinner`

`Spinner` renders an indeterminate activity indicator available in rotating ring and pulsing dots variants with semantic tones and reduced-motion support. Exported from `@voloux/ui` and `@voloux/ui/feedback`.

## Usage

```tsx
import { Spinner } from "@voloux/ui/feedback";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <Spinner />
    </VolouxProvider>
  );
}
```

## Props

| Name        | Type                             | Default            | Description                                                              |
| ----------- | -------------------------------- | ------------------ | ------------------------------------------------------------------------ |
| `variant`   | `SpinnerVariant`                 | `"ring"`           | Visual layout variant for the component                                  |
| `size`      | `"sm" \| "md" \| "lg" \| number` | `"md"`             | Named sizes follow the text, numbers are pixels                          |
| `tone`      | `SemanticTone`                   | `"brand"`          | Semantic color ramp applied to background, border, and foreground tokens |
| `ariaLabel` | `string`                         | `messages.loading` | Accessible label exposed to assistive technologies                       |
| `id`        | `string`                         | `undefined`        | Explicit element identifier used for label association and DOM targeting |
| `testId`    | `string`                         | `undefined`        | Stable `data-testid` selector for automated tests                        |
| `style`     | `PrimitiveStyle`                 | `undefined`        | Inline style overrides merged onto the root element                      |

_Source: `packages/ui/src/components/spinner/types/spinner_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `SpinnerModel` and behavior in `SpinnerController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.icons.lineCap`, `config.motion.pauseOffscreenAnimations`, `config.motion.reducedMotion` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="status"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
