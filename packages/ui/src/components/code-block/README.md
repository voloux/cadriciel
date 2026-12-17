# `CodeBlock`

`CodeBlock` renders a syntax-ready multiline code block with line numbers, diff highlighting, word-wrap toggle, collapsible overflow, and one-click clipboard copy. Exported from `@voloux/ui` and `@voloux/ui/typography`.

## Usage

```tsx
import { VolouxProvider } from "@voloux/ui/surface";
import { CodeBlock } from "@voloux/ui/typography";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <CodeBlock code="const ready = true;" />
    </VolouxProvider>
  );
}
```

## Props

| Name              | Type                | Default     | Description                                                              |
| ----------------- | ------------------- | ----------- | ------------------------------------------------------------------------ |
| `code`            | `string`            | Required    | Source code string displayed with formatting and optional line numbers   |
| `language`        | `string`            | `undefined` | Programming language hint used for syntax tokenization                   |
| `title`           | `string`            | `undefined` | Primary heading content displayed in the header region                   |
| `showLineNumbers` | `boolean`           | `undefined` | Controls visibility of the line numbers                                  |
| `highlightLines`  | `readonly number[]` | `undefined` | Configures highlight lines behavior                                      |
| `addedLines`      | `readonly number[]` | `undefined` | Configures added lines behavior                                          |
| `removedLines`    | `readonly number[]` | `undefined` | Configures removed lines behavior                                        |
| `wordWrap`        | `boolean`           | `undefined` | Configures word wrap behavior                                            |
| `showWrapToggle`  | `boolean`           | `undefined` | Controls visibility of the wrap toggle                                   |
| `maxLines`        | `number`            | `undefined` | Configures max lines behavior                                            |
| `defaultExpanded` | `boolean`           | `undefined` | Initial uncontrolled expanded                                            |
| `copyable`        | `boolean`           | `undefined` | Configures copyable behavior                                             |
| `copyLabel`       | `string`            | `undefined` | Configures copy label behavior                                           |
| `copiedLabel`     | `string`            | `undefined` | Configures copied label behavior                                         |
| `id`              | `string`            | `undefined` | Explicit element identifier used for label association and DOM targeting |
| `testId`          | `string`            | `undefined` | Stable `data-testid` selector for automated tests                        |
| `ariaLabel`       | `string`            | `undefined` | Accessible label exposed to assistive technologies                       |
| `style`           | `PrimitiveStyle`    | `undefined` | Inline style overrides merged onto the root element                      |

_Source: `packages/ui/src/components/code-block/types/code_block_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `CodeBlockModel`, behavior in `CodeBlockController`, and style resolution in `CodeBlockStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.icons.strokeWidth`, `config.interaction.focusRing`, `config.motion.durationScale`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.roles` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="button"`, `role="status"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
