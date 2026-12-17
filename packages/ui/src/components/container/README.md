# `Container`

`Container` renders a centers and constrains page content to a responsive max-width breakpoint with token-driven horizontal padding and optional safe-area insets. Exported from `@voloux/ui` and `@voloux/ui/layout`.

## Usage

```tsx
import { Container } from "@voloux/ui/layout";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <Container>Content</Container>
    </VolouxProvider>
  );
}
```

## Props

| Name             | Type                                              | Default     | Description                                                              |
| ---------------- | ------------------------------------------------- | ----------- | ------------------------------------------------------------------------ |
| `maxWidth`       | `"sm" \| "md" \| "lg" \| "xl" \| "xxl" \| "full"` | `undefined` | Configures max width behavior                                            |
| `padding`        | `number \| string`                                | `undefined` | Inner padding in pixels or spacing token key                             |
| `centered`       | `boolean`                                         | `undefined` | Configures centered behavior                                             |
| `safeArea`       | `boolean`                                         | `undefined` | Wraps layout edges with safe-area insets when enabled                    |
| `containerQuery` | `boolean`                                         | `undefined` | Enables CSS inline-size container query containment when config permits  |
| `containerName`  | `string`                                          | `undefined` | Optional CSS `container-name` identifier paired with container queries   |
| `as`             | `BoxProps["as"]`                                  | `undefined` | Semantic host element tag rendered on web platforms                      |
| `role`           | `string`                                          | `undefined` | Explicit `ARIA` role override for the root element                       |
| `ariaLabel`      | `string`                                          | `undefined` | Accessible label exposed to assistive technologies                       |
| `id`             | `string`                                          | `undefined` | Explicit element identifier used for label association and DOM targeting |
| `testId`         | `string`                                          | `undefined` | Stable `data-testid` selector for automated tests                        |
| `style`          | `PrimitiveStyle`                                  | `undefined` | Inline style overrides merged onto the root element                      |
| `ref`            | `Ref<unknown>`                                    | `undefined` | Forwarded reference to the underlying host element                       |
| `children`       | `ReactNode`                                       | `undefined` | Nested content rendered inside the component                             |

_Source: `packages/ui/src/components/container/types/container_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `ContainerModel`, behavior in `ContainerController`, and style resolution in `ContainerStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.layout.breakpoints`, `config.layout.containerQueries`, `config.layout.safeArea`, `config.motion.durationScale`, `config.motion.layoutTransitions`, `config.motion.reducedMotion` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
