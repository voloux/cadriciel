# `Blockquote`

`Blockquote` renders a styled semantic quotation block with an accented leading border, optional author and citation attribution, and collapsible long-form overflow. Exported from `@voloux/ui` and `@voloux/ui/typography`.

## Usage

```tsx
import { VolouxProvider } from "@voloux/ui/surface";
import { Blockquote } from "@voloux/ui/typography";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <Blockquote>Content</Blockquote>
    </VolouxProvider>
  );
}
```

## Props

| Name              | Type             | Default     | Description                                                              |
| ----------------- | ---------------- | ----------- | ------------------------------------------------------------------------ |
| `children`        | `ReactNode`      | `undefined` | Nested content rendered inside the component                             |
| `cite`            | `string`         | `undefined` | Configures cite behavior                                                 |
| `author`          | `string`         | `""`        | Configures author behavior                                               |
| `tone`            | `SemanticTone`   | `undefined` | Semantic color ramp applied to background, border, and foreground tokens |
| `collapsible`     | `boolean`        | `undefined` | Configures collapsible behavior                                          |
| `collapsedLines`  | `number`         | `undefined` | Configures collapsed lines behavior                                      |
| `defaultExpanded` | `boolean`        | `undefined` | Initial uncontrolled expanded                                            |
| `expandLabel`     | `string`         | `undefined` | Configures expand label behavior                                         |
| `collapseLabel`   | `string`         | `undefined` | Configures collapse label behavior                                       |
| `id`              | `string`         | `undefined` | Explicit element identifier used for label association and DOM targeting |
| `testId`          | `string`         | `undefined` | Stable `data-testid` selector for automated tests                        |
| `ariaLabel`       | `string`         | `undefined` | Accessible label exposed to assistive technologies                       |
| `style`           | `PrimitiveStyle` | `undefined` | Inline style overrides merged onto the root element                      |

_Source: `packages/ui/src/components/blockquote/types/blockquote_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `BlockquoteModel`, behavior in `BlockquoteController`, and style resolution in `BlockquoteStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.press`, `config.motion.durationScale`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.roles`, `config.typography.weights` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
