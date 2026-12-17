# `Rating`

`Rating` renders an interactive star rating slider supporting whole and half-step increments, arrow-key navigation, custom maximum scales, and read-only display. Exported from `@voloux/ui` and `@voloux/ui/selection`.

## Usage

```tsx
import { Rating } from "@voloux/ui/selection";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <Rating />
    </VolouxProvider>
  );
}
```

## Props

| Name           | Type                                                          | Default     | Description                                                              |
| -------------- | ------------------------------------------------------------- | ----------- | ------------------------------------------------------------------------ |
| `value`        | `number`                                                      | Derived     | Controlled value of the component                                        |
| `defaultValue` | `number`                                                      | `undefined` | Initial value used in uncontrolled mode                                  |
| `max`          | `number`                                                      | `undefined` | Maximum allowed numeric value                                            |
| `allowHalf`    | `boolean`                                                     | `undefined` | Configures allow half behavior                                           |
| `readOnly`     | `boolean`                                                     | `undefined` | Prevents edits while keeping value focusable and selectable              |
| `disabled`     | `boolean`                                                     | `undefined` | Disables interaction and applies muted visual styling when `true`        |
| `onChange`     | `((value: number) => void)`                                   | `undefined` | Callback invoked whenever the active value changes                       |
| `renderIcon`   | `((state: RatingFillState, starNumber: number) => ReactNode)` | `undefined` | Configures render icon behavior                                          |
| `tone`         | `SemanticTone`                                                | `"warning"` | Semantic color ramp applied to background, border, and foreground tokens |
| `size`         | `number`                                                      | `20`        | Control sizing step scaled by active geometry density                    |
| `ariaLabel`    | `string`                                                      | `"Rating"`  | Accessible label exposed to assistive technologies                       |
| `id`           | `string`                                                      | Derived     | Explicit element identifier used for label association and DOM targeting |
| `testId`       | `string`                                                      | `undefined` | Stable `data-testid` selector for automated tests                        |
| `style`        | `PrimitiveStyle`                                              | `undefined` | Inline style overrides merged onto the root element                      |
| `ref`          | `Ref<unknown>`                                                | `undefined` | Forwarded reference to the underlying host element                       |

_Source: `packages/ui/src/components/rating/types/rating_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `RatingModel` and behavior in `RatingController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.focusRing`, `config.interaction.scrubbing` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="slider"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
