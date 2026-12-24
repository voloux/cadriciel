# `ButtonGroup`

`ButtonGroup` groups related buttons horizontally or vertically with shared size, emphasis, tone, and optional consistently joined borders. Exported from `@voloux/ui` and `@voloux/ui/actions`.

In an attached group every `Button`, `IconButton`, and `ToggleButton` keeps the configured button radius on the outer corners of the bar only, and nothing is clipped, so focus rings stay whole. Fragments and conditional children are fine.

## Usage

```tsx
import { ButtonGroup } from "@voloux/ui/actions";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <ButtonGroup>Content</ButtonGroup>
    </VolouxProvider>
  );
}
```

## Props

| Name          | Type                         | Default        | Description                                                              |
| ------------- | ---------------------------- | -------------- | ------------------------------------------------------------------------ |
| `orientation` | `"horizontal" \| "vertical"` | `"horizontal"` | Layout axis (`horizontal` or `vertical`)                                 |
| `attached`    | `boolean`                    | `true`         | Joins the buttons into one bar with shared borders and a single shadow   |
| `size`        | `ButtonSize`                 | `undefined`    | Control sizing step scaled by active geometry density                    |
| `emphasis`    | `SurfaceEmphasis`            | `undefined`    | Surface emphasis tier controlling fill, border, and elevation weight     |
| `tone`        | `SemanticTone`               | `undefined`    | Semantic color ramp applied to background, border, and foreground tokens |
| `disabled`    | `boolean`                    | `undefined`    | Disables interaction and applies muted visual styling when `true`        |
| `ariaLabel`   | `string`                     | `undefined`    | Accessible label exposed to assistive technologies                       |
| `id`          | `string`                     | `undefined`    | Explicit element identifier used for label association and DOM targeting |
| `testId`      | `string`                     | `undefined`    | Stable `data-testid` selector for automated tests                        |
| `style`       | `PrimitiveStyle`             | `undefined`    | Inline style overrides merged onto the root element                      |
| `children`    | `ReactNode`                  | `undefined`    | Nested content rendered inside the component                             |

_Source: `packages/ui/src/components/button-group/types/button_group_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `ButtonGroupModel` and behavior in `ButtonGroupController` under unidirectional `MVC` layer rules.
- **Accessibility and keyboard support:** Automatically exposes `role="group"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
