# `Text`

`Text` renders a core typographic primitive for body prose, labels, captions, and overlines with semantic tones, tabular numerals, and expandable line clamping. Exported from `@voloux/ui` and `@voloux/ui/typography`.

## Usage

```tsx
import { VolouxProvider } from "@voloux/ui/surface";
import { Text } from "@voloux/ui/typography";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <Text>Content</Text>
    </VolouxProvider>
  );
}
```

## Props

| Name              | Type                                                             | Default     | Description                                                              |
| ----------------- | ---------------------------------------------------------------- | ----------- | ------------------------------------------------------------------------ |
| `variant`         | `"body" \| "label" \| "caption" \| "overline"`                   | `undefined` | Visual layout variant for the component                                  |
| `size`            | `"xs" \| "sm" \| "md" \| "lg" \| "xl"`                           | `undefined` | Step of the type scale                                                   |
| `weight`          | `"regular" \| "medium" \| "semibold" \| "bold"`                  | `undefined` | Configures weight behavior                                               |
| `tone`            | `SemanticTone`                                                   | `undefined` | Semantic color ramp applied to background, border, and foreground tokens |
| `muted`           | `boolean`                                                        | `undefined` | Configures muted behavior                                                |
| `align`           | `"left" \| "center" \| "right" \| "justify" \| "start" \| "end"` | `undefined` | Cross-axis alignment of child items                                      |
| `numberOfLines`   | `number`                                                         | `undefined` | Configures number of lines behavior                                      |
| `expandable`      | `boolean`                                                        | `undefined` | Configures expandable behavior                                           |
| `defaultExpanded` | `boolean`                                                        | `undefined` | Initial uncontrolled expanded                                            |
| `expandLabel`     | `string`                                                         | `undefined` | Configures expand label behavior                                         |
| `collapseLabel`   | `string`                                                         | `undefined` | Configures collapse label behavior                                       |
| `tabularNumerals` | `boolean`                                                        | `undefined` | Configures tabular numerals behavior                                     |
| `selectable`      | `boolean`                                                        | `undefined` | Configures selectable behavior                                           |
| `as`              | `"span" \| "p" \| "label" \| "strong" \| "em"`                   | `undefined` | Semantic host element tag rendered on web platforms                      |
| `htmlFor`         | `string`                                                         | `undefined` | Configures html for behavior                                             |
| `id`              | `string`                                                         | `undefined` | Explicit element identifier used for label association and DOM targeting |
| `testId`          | `string`                                                         | `undefined` | Stable `data-testid` selector for automated tests                        |
| `ariaLabel`       | `string`                                                         | `undefined` | Accessible label exposed to assistive technologies                       |
| `style`           | `PrimitiveStyle`                                                 | `undefined` | Inline style overrides merged onto the root element                      |
| `children`        | `ReactNode`                                                      | `undefined` | Nested content rendered inside the component                             |

_Source: `packages/ui/src/components/text/types/text_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `TextModel`, behavior in `TextController`, and style resolution in `TextStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.motion.durationScale`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.overlineTransform`, `config.typography.roles`, `config.typography.tabularNumerals`, `config.typography.weights` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
