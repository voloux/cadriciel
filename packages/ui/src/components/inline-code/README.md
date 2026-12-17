# `InlineCode`

`InlineCode` renders a monospace inline code token for embedding commands, identifiers, and prop values inside running prose, with optional click-to-copy support. Exported from `@voloux/ui` and `@voloux/ui/typography`.

## Usage

```tsx
import { VolouxProvider } from "@voloux/ui/surface";
import { InlineCode } from "@voloux/ui/typography";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <InlineCode>Content</InlineCode>
    </VolouxProvider>
  );
}
```

## Props

| Name          | Type                   | Default     | Description                                                              |
| ------------- | ---------------------- | ----------- | ------------------------------------------------------------------------ |
| `children`    | `ReactNode`            | `undefined` | Nested content rendered inside the component                             |
| `tone`        | `SemanticTone`         | `undefined` | Semantic color ramp applied to background, border, and foreground tokens |
| `size`        | `"xs" \| "sm" \| "md"` | `undefined` | Control sizing step scaled by active geometry density                    |
| `copyable`    | `boolean`              | `undefined` | Configures copyable behavior                                             |
| `copyValue`   | `string`               | `undefined` | Configures copy value behavior                                           |
| `copiedLabel` | `string`               | `undefined` | Configures copied label behavior                                         |
| `id`          | `string`               | `undefined` | Explicit element identifier used for label association and DOM targeting |
| `testId`      | `string`               | `undefined` | Stable `data-testid` selector for automated tests                        |
| `ariaLabel`   | `string`               | `undefined` | Accessible label exposed to assistive technologies                       |
| `style`       | `PrimitiveStyle`       | `undefined` | Inline style overrides merged onto the root element                      |

_Source: `packages/ui/src/components/inline-code/types/inline_code_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `InlineCodeModel`, behavior in `InlineCodeController`, and style resolution in `InlineCodeStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.haptics`, `config.interaction.press`, `config.layout.zIndex`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.roles` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="status"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
