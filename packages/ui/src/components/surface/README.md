# `Surface`

`Surface` renders a foundational material primitive that renders elevation tiers, semantic emphasis levels, interactive states, and liquid-glass physics backed by Voloux design tokens. Exported from `@voloux/ui` and `@voloux/ui/layout`.

## Usage

```tsx
import { Surface } from "@voloux/ui/layout";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <Surface>Content</Surface>
    </VolouxProvider>
  );
}
```

## Props

| Name                 | Type                                                                              | Default     | Description                                                                 |
| -------------------- | --------------------------------------------------------------------------------- | ----------- | --------------------------------------------------------------------------- |
| `tier`               | `SurfaceTier`                                                                     | `undefined` | Surface elevation tier controlling depth, translucency, and backdrop blur   |
| `emphasis`           | `SurfaceEmphasis`                                                                 | `undefined` | Surface emphasis tier controlling fill, border, and elevation weight        |
| `tone`               | `SemanticTone`                                                                    | `undefined` | Semantic color ramp applied to background, border, and foreground tokens    |
| `state`              | `SurfaceInteractionState`                                                         | `undefined` | Configures state behavior                                                   |
| `interactive`        | `boolean`                                                                         | `undefined` | Enables interactive hover, press, and focus styling                         |
| `radius`             | `keyof CompiledTokenSet["radii"] \| number`                                       | `undefined` | Corner radius override in pixels or radius token key                        |
| `padding`            | `number \| string`                                                                | `undefined` | Inner padding in pixels or spacing token key                                |
| `containerQuery`     | `boolean`                                                                         | `undefined` | Enables CSS inline-size container query containment when config permits     |
| `pointerAngle`       | `number`                                                                          | `undefined` | Configures pointer angle behavior                                           |
| `tilt`               | `boolean`                                                                         | `undefined` | Enables subtle perspective tilt tracking pointer movement                   |
| `sheen`              | `boolean`                                                                         | `undefined` | Enables pointer-reactive specular sheen highlight on hover                  |
| `disabled`           | `boolean`                                                                         | `undefined` | Disables interaction and applies muted visual styling when `true`           |
| `loading`            | `boolean`                                                                         | `undefined` | Displays loading feedback and suppresses duplicate activation while pending |
| `selected`           | `boolean`                                                                         | `undefined` | Marks the element as actively selected                                      |
| `invalid`            | `boolean`                                                                         | `undefined` | Applies error tone styling and `aria-invalid` semantics                     |
| `onPress`            | `(() => void)`                                                                    | `undefined` | Callback invoked on primary pointer click or keyboard activation            |
| `onHoverChange`      | `((hovered: boolean) => void)`                                                    | `undefined` | Callback invoked on hover change                                            |
| `onFocusChange`      | `((focused: boolean) => void)`                                                    | `undefined` | Callback invoked on focus change                                            |
| `accessibilityLabel` | `string`                                                                          | `undefined` | Configures accessibility label behavior                                     |
| `accessibilityRole`  | `\| "button" \| "link" \| "tab" \| "menuitem" \| "checkbox" \| "radio" \| "sw...` | `undefined` | Configures accessibility role behavior                                      |
| `as`                 | `\| "div" \| "section" \| "article" \| "header" \| "footer" \| "nav" \| "main...` | `undefined` | Semantic host element tag rendered on web platforms                         |
| `className`          | `string`                                                                          | `undefined` | Optional CSS class name forwarded on web renderers                          |
| `style`              | `PrimitiveStyle`                                                                  | `undefined` | Inline style overrides merged onto the root element                         |
| `role`               | `string`                                                                          | `undefined` | Explicit `ARIA` role override for the root element                          |
| `id`                 | `string`                                                                          | `undefined` | Explicit element identifier used for label association and DOM targeting    |
| `testId`             | `string`                                                                          | `undefined` | Stable `data-testid` selector for automated tests                           |
| `ref`                | `Ref<unknown>`                                                                    | `undefined` | Forwarded reference to the underlying host element                          |
| `children`           | `ReactNode`                                                                       | `undefined` | Nested content rendered inside the component                                |

_Source: `packages/ui/src/components/surface/types/surface_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `SurfaceModel` and behavior in `SurfaceController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.layout.containerQueries` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
