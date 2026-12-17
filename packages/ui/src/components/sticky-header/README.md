# `StickyHeader`

`StickyHeader` renders a top header bar that pins to the viewport and transitions its surface emphasis and elevation tier once scroll offset crosses a configurable threshold. Exported from `@voloux/ui` and `@voloux/ui/layout`.

## Usage

```tsx
import { StickyHeader } from "@voloux/ui/layout";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <StickyHeader>Content</StickyHeader>
    </VolouxProvider>
  );
}
```

## Props

| Name             | Type                         | Default     | Description                                                              |
| ---------------- | ---------------------------- | ----------- | ------------------------------------------------------------------------ |
| `scrolled`       | `boolean`                    | `undefined` | Configures scrolled behavior                                             |
| `scrollOffset`   | `number`                     | `undefined` | Configures scroll offset behavior                                        |
| `threshold`      | `number`                     | `undefined` | Configures threshold behavior                                            |
| `hideOnScroll`   | `boolean`                    | `undefined` | Configures hide on scroll behavior                                       |
| `safeArea`       | `boolean`                    | `undefined` | Wraps layout edges with safe-area insets when enabled                    |
| `pinnedEmphasis` | `SurfaceEmphasis`            | `undefined` | Configures pinned emphasis behavior                                      |
| `pinnedTier`     | `SurfaceTier`                | `undefined` | Configures pinned tier behavior                                          |
| `padding`        | `number \| string`           | `undefined` | Inner padding in pixels or spacing token key                             |
| `as`             | `"header" \| "div" \| "nav"` | `"header"`  | Semantic host element tag rendered on web platforms                      |
| `role`           | `string`                     | `undefined` | Explicit `ARIA` role override for the root element                       |
| `id`             | `string`                     | `undefined` | Explicit element identifier used for label association and DOM targeting |
| `testId`         | `string`                     | `undefined` | Stable `data-testid` selector for automated tests                        |
| `style`          | `PrimitiveStyle`             | `undefined` | Inline style overrides merged onto the root element                      |
| `ref`            | `Ref<unknown>`               | `undefined` | Forwarded reference to the underlying host element                       |
| `children`       | `ReactNode`                  | `undefined` | Nested content rendered inside the component                             |

_Source: `packages/ui/src/components/sticky-header/types/sticky_header_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `StickyHeaderModel`, behavior in `StickyHeaderController`, and style resolution in `StickyHeaderStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.layout.safeArea`, `config.layout.zIndex`, `config.motion.durationScale`, `config.motion.reducedMotion`, `config.surface.border`, `config.surface.material` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
