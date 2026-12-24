# `Stack`

`Stack` renders an one-dimensional flex layout primitive for arranging elements vertically or horizontally with semantic spacing tokens, alignment controls, wrapping, and optional dividers. Exported from `@voloux/ui` and `@voloux/ui/layout`.

## Usage

```tsx
import { Stack } from "@voloux/ui/layout";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <Stack>Content</Stack>
    </VolouxProvider>
  );
}
```

## Props

| Name        | Type                                                                | Default     | Description                                                                |
| ----------- | ------------------------------------------------------------------- | ----------- | -------------------------------------------------------------------------- |
| `direction` | `"vertical" \| "horizontal"`                                        | `undefined` | Flex layout or reading direction                                           |
| `gap`       | `number \| string`                                                  | `undefined` | Space between children: pixels, a spacing step (`"3"`), or a size (`"md"`) |
| `align`     | `"start" \| "center" \| "end" \| "stretch" \| "baseline"`           | `undefined` | Cross-axis alignment of child items                                        |
| `justify`   | `"start" \| "center" \| "end" \| "between" \| "around" \| "evenly"` | `undefined` | Main-axis distribution of child items                                      |
| `wrap`      | `boolean`                                                           | `undefined` | Configures wrap behavior                                                   |
| `reverse`   | `boolean`                                                           | `undefined` | Configures reverse behavior                                                |
| `divider`   | `ReactNode`                                                         | `undefined` | Configures divider behavior                                                |
| `dir`       | `"ltr" \| "rtl" \| "auto"`                                          | `undefined` | Explicit text direction override (`ltr` or `rtl`)                          |
| `as`        | `BoxProps["as"]`                                                    | `undefined` | Semantic host element tag rendered on web platforms                        |
| `role`      | `string`                                                            | `undefined` | Explicit `ARIA` role override for the root element                         |
| `ariaLabel` | `string`                                                            | `undefined` | Accessible label exposed to assistive technologies                         |
| `id`        | `string`                                                            | `undefined` | Explicit element identifier used for label association and DOM targeting   |
| `testId`    | `string`                                                            | `undefined` | Stable `data-testid` selector for automated tests                          |
| `style`     | `PrimitiveStyle`                                                    | `undefined` | Inline style overrides merged onto the root element                        |
| `ref`       | `Ref<unknown>`                                                      | `undefined` | Forwarded reference to the underlying host element                         |
| `children`  | `ReactNode`                                                         | `undefined` | Nested content rendered inside the component                               |

_Source: `packages/ui/src/components/stack/types/stack_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `StackModel`, behavior in `StackController`, and style resolution in `StackStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.layout.direction`, `config.motion.durationScale`, `config.motion.layoutTransitions`, `config.motion.reducedMotion` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
