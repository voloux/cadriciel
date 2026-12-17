# `Heading`

`Heading` renders a semantic section heading decoupled from visual scale, supporting display-to-xs sizing tiers, semantic tones, line clamping, and copyable anchor links. Exported from `@voloux/ui` and `@voloux/ui/typography`.

## Usage

```tsx
import { VolouxProvider } from "@voloux/ui/surface";
import { Heading } from "@voloux/ui/typography";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <Heading>Content</Heading>
    </VolouxProvider>
  );
}
```

## Props

| Name                | Type                                                                               | Default     | Description                                                              |
| ------------------- | ---------------------------------------------------------------------------------- | ----------- | ------------------------------------------------------------------------ |
| `level`             | `1 \| 2 \| 3 \| 4 \| 5 \| 6`                                                       | `undefined` | Configures level behavior                                                |
| `size`              | `\| "xs" \| "sm" \| "md" \| "lg" \| "xl" \| "displaySm" \| "displayMd" \| "dis...` | `undefined` | Control sizing step scaled by active geometry density                    |
| `tone`              | `SemanticTone`                                                                     | `undefined` | Semantic color ramp applied to background, border, and foreground tokens |
| `align`             | `"left" \| "center" \| "right" \| "justify" \| "start" \| "end"`                   | `undefined` | Cross-axis alignment of child items                                      |
| `numberOfLines`     | `number`                                                                           | `undefined` | Configures number of lines behavior                                      |
| `selectable`        | `boolean`                                                                          | `undefined` | Configures selectable behavior                                           |
| `anchorId`          | `string`                                                                           | `undefined` | Configures anchor id behavior                                            |
| `anchorHref`        | `string`                                                                           | `undefined` | Configures anchor href behavior                                          |
| `copyAnchorLabel`   | `string`                                                                           | `undefined` | Configures copy anchor label behavior                                    |
| `copiedAnchorLabel` | `string`                                                                           | `undefined` | Configures copied anchor label behavior                                  |
| `id`                | `string`                                                                           | `undefined` | Explicit element identifier used for label association and DOM targeting |
| `testId`            | `string`                                                                           | `undefined` | Stable `data-testid` selector for automated tests                        |
| `ariaLabel`         | `string`                                                                           | `undefined` | Accessible label exposed to assistive technologies                       |
| `style`             | `PrimitiveStyle`                                                                   | `undefined` | Inline style overrides merged onto the root element                      |
| `children`          | `ReactNode`                                                                        | `undefined` | Nested content rendered inside the component                             |

_Source: `packages/ui/src/components/heading/types/heading_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `HeadingModel`, behavior in `HeadingController`, and style resolution in `HeadingStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.haptics`, `config.motion.durationScale`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.headingLetterSpacing`, `config.typography.headingTransform` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
