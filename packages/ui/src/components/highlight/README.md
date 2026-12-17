# `Highlight`

`Highlight` highlights matching substrings within body copy using semantic tone markers, supporting multiple queries, case sensitivity, and active match navigation. Exported from `@voloux/ui` and `@voloux/ui/typography`.

## Usage

```tsx
import { VolouxProvider } from "@voloux/ui/surface";
import { Highlight } from "@voloux/ui/typography";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <Highlight text="Voloux UI" queries={[]} />
    </VolouxProvider>
  );
}
```

## Props

| Name               | Type                | Default     | Description                                                              |
| ------------------ | ------------------- | ----------- | ------------------------------------------------------------------------ |
| `text`             | `string`            | Required    | Plain text input processed or displayed by the component                 |
| `queries`          | `readonly string[]` | Required    | Search terms matched and highlighted within the text                     |
| `activeMatchIndex` | `number`            | `undefined` | Configures active match index behavior                                   |
| `caseSensitive`    | `boolean`           | `undefined` | Configures case sensitive behavior                                       |
| `tone`             | `SemanticTone`      | `undefined` | Semantic color ramp applied to background, border, and foreground tokens |
| `id`               | `string`            | `undefined` | Explicit element identifier used for label association and DOM targeting |
| `testId`           | `string`            | `undefined` | Stable `data-testid` selector for automated tests                        |
| `ariaLabel`        | `string`            | `undefined` | Accessible label exposed to assistive technologies                       |
| `style`            | `PrimitiveStyle`    | `undefined` | Inline style overrides merged onto the root element                      |

_Source: `packages/ui/src/components/highlight/types/highlight_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `HighlightModel`, behavior in `HighlightController`, and style resolution in `HighlightStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.motion.reducedMotion`, `config.typography.weights` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
