# `AspectRatio`

`AspectRatio` renders a constrains media and container children to a deterministic width-to-height aspect ratio with optional corner radius and overflow clipping. Exported from `@voloux/ui` and `@voloux/ui/layout`.

## Usage

```tsx
import { AspectRatio } from "@voloux/ui/layout";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <AspectRatio>Content</AspectRatio>
    </VolouxProvider>
  );
}
```

## Props

| Name        | Type                                        | Default     | Description                                                              |
| ----------- | ------------------------------------------- | ----------- | ------------------------------------------------------------------------ |
| `ratio`     | `number`                                    | `undefined` | Target width-to-height numeric aspect ratio                              |
| `radius`    | `keyof CompiledTokenSet["radii"] \| number` | `undefined` | Corner radius override in pixels or radius token key                     |
| `overflow`  | `"hidden" \| "visible"`                     | `undefined` | Configures overflow behavior                                             |
| `as`        | `BoxProps["as"]`                            | `undefined` | Semantic host element tag rendered on web platforms                      |
| `role`      | `string`                                    | `undefined` | Explicit `ARIA` role override for the root element                       |
| `ariaLabel` | `string`                                    | `undefined` | Accessible label exposed to assistive technologies                       |
| `id`        | `string`                                    | `undefined` | Explicit element identifier used for label association and DOM targeting |
| `testId`    | `string`                                    | `undefined` | Stable `data-testid` selector for automated tests                        |
| `style`     | `PrimitiveStyle`                            | `undefined` | Inline style overrides merged onto the root element                      |
| `ref`       | `Ref<unknown>`                              | `undefined` | Forwarded reference to the underlying host element                       |
| `children`  | `ReactNode`                                 | `undefined` | Nested content rendered inside the component                             |

_Source: `packages/ui/src/components/aspect-ratio/types/aspect_ratio_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `AspectRatioModel`, behavior in `AspectRatioController`, and style resolution in `AspectRatioStyleResolver` under unidirectional `MVC` layer rules.
- **Exact fit:** Content with `height: "100%"` ends exactly at the lower edge in every browser. It stands in a box that fills the frame, except when `style` lays out the content (`display`, `alignItems`, `gap`, …), `overflow` is `"visible"`, or `as` is a list, figure, or fieldset: then it stands directly in the frame.
- **Configuration integration:** Reads `config.motion.durationScale`, `config.motion.reducedMotion` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
