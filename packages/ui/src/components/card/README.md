# `Card`

`Card` renders a structured surface container with optional media, header, and footer slots, semantic tones, elevation tiers, and interactive selection states. Exported from `@voloux/ui` and `@voloux/ui/collections`.

## Usage

```tsx
import { Card } from "@voloux/ui/collections";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <Card>Content</Card>
    </VolouxProvider>
  );
}
```

## Props

| Name             | Type                                         | Default                         | Description                                                               |
| ---------------- | -------------------------------------------- | ------------------------------- | ------------------------------------------------------------------------- |
| `as`             | `"div" \| "article" \| "section" \| "aside"` | `"div"`                         | Semantic host element tag rendered on web platforms                       |
| `media`          | `ReactNode`                                  | `undefined`                     | Optional media slot rendered at the leading edge                          |
| `header`         | `ReactNode`                                  | `undefined`                     | Optional header slot rendered above the main body                         |
| `footer`         | `ReactNode`                                  | `undefined`                     | Optional footer slot for secondary actions or metadata                    |
| `children`       | `ReactNode`                                  | `undefined`                     | Nested content rendered inside the component                              |
| `interactive`    | `boolean`                                    | `undefined`                     | Enables interactive hover, press, and focus styling                       |
| `selected`       | `boolean`                                    | `undefined`                     | Marks the element as actively selected                                    |
| `disabled`       | `boolean`                                    | `undefined`                     | Disables interaction and applies muted visual styling when `true`         |
| `onPress`        | `(() => void)`                               | `undefined`                     | Callback invoked on primary pointer click or keyboard activation          |
| `onLongPress`    | `(() => void)`                               | `undefined`                     | Callback invoked on long press                                            |
| `tone`           | `SemanticTone`                               | Derived                         | Semantic color ramp applied to background, border, and foreground tokens  |
| `emphasis`       | `SurfaceEmphasis`                            | `config.defaults.card.emphasis` | Surface emphasis tier controlling fill, border, and elevation weight      |
| `tier`           | `SurfaceTier`                                | `config.defaults.card.tier`     | Surface elevation tier controlling depth, translucency, and backdrop blur |
| `tilt`           | `boolean`                                    | `undefined`                     | Enables subtle perspective tilt tracking pointer movement                 |
| `sheen`          | `boolean`                                    | `undefined`                     | Enables pointer-reactive specular sheen highlight on hover                |
| `padding`        | `number`                                     | Derived                         | Inner padding in pixels                                                   |
| `radius`         | `number`                                     | `undefined`                     | Corner radius override in pixels or radius token key                      |
| `containerQuery` | `boolean`                                    | `undefined`                     | Enables CSS inline-size container query containment when config permits   |
| `ariaLabel`      | `string`                                     | `undefined`                     | Accessible label exposed to assistive technologies                        |
| `id`             | `string`                                     | `undefined`                     | Explicit element identifier used for label association and DOM targeting  |
| `testId`         | `string`                                     | `undefined`                     | Stable `data-testid` selector for automated tests                         |
| `style`          | `PrimitiveStyle`                             | `undefined`                     | Inline style overrides merged onto the root element                       |
| `ref`            | `Ref<unknown>`                               | `undefined`                     | Forwarded reference to the underlying host element                        |

_Source: `packages/ui/src/components/card/types/card_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `CardModel`, behavior in `CardController`, and style resolution in `CardStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.card`, `config.defaults.tokens`, `config.geometry.concentricRadius`, `config.geometry.concentricRadiusFloor`, `config.interaction.focusRing`, `config.interaction.hover` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** A pressable card has one button behind its content, named by `ariaLabel`, the header, or else the body. React Native on iOS reads the text that you pass in the header or body; when a component draws it, set `ariaLabel` there. Controls inside the card stay separate, so screen readers and the keyboard reach them.
- **Presses on the content:** A click anywhere on the card presses it and moves the focus to its button. Controls and pressable cards inside keep their own presses and drags, and dragging the mouse over text selects it. Mark areas of your own controls with `NestedEventGuard.PRESS_AREA` from `@voloux/ui/core`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
