# `SurfaceFrame`

`SurfaceFrame` renders a surface runtime component for `@voloux/ui`. Exported from `@voloux/ui/surface`.

## Usage

```tsx
import { VolouxProvider } from "@voloux/ui/surface";
import { SurfaceFrame } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <SurfaceFrame>Content</SurfaceFrame>
    </VolouxProvider>
  );
}
```

## Props

| Name                | Type                                                                              | Default     | Description                                                                                                                                                                                                                       |
| ------------------- | --------------------------------------------------------------------------------- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tier`              | `SurfaceTier`                                                                     | `"base"`    | Surface elevation tier controlling depth, translucency, and backdrop blur                                                                                                                                                         |
| `emphasis`          | `SurfaceEmphasis`                                                                 | `"soft"`    | Surface emphasis tier controlling fill, border, and elevation weight                                                                                                                                                              |
| `tone`              | `SemanticTone`                                                                    | `"neutral"` | Semantic color ramp applied to background, border, and foreground tokens                                                                                                                                                          |
| `state`             | `SurfaceInteractionState`                                                         | `"rest"`    | Configures state behavior                                                                                                                                                                                                         |
| `focused`           | `boolean`                                                                         | `undefined` | Configures focused behavior                                                                                                                                                                                                       |
| `invalid`           | `boolean`                                                                         | `undefined` | Applies error tone styling and `aria-invalid` semantics                                                                                                                                                                           |
| `selected`          | `boolean`                                                                         | `undefined` | Marks the element as actively selected                                                                                                                                                                                            |
| `radius`            | `number`                                                                          | `undefined` | Corner radius override in pixels or radius token key                                                                                                                                                                              |
| `padding`           | `number`                                                                          | `undefined` | Inner padding in pixels or spacing token key                                                                                                                                                                                      |
| `pointerAngle`      | `number`                                                                          | `undefined` | Configures pointer angle behavior                                                                                                                                                                                                 |
| `suppressTransform` | `boolean`                                                                         | `undefined` | Configures suppress transform behavior                                                                                                                                                                                            |
| `tilt`              | `boolean`                                                                         | `undefined` | Enables subtle perspective tilt tracking pointer movement                                                                                                                                                                         |
| `sheen`             | `boolean`                                                                         | `undefined` | Enables pointer-reactive specular sheen highlight on hover                                                                                                                                                                        |
| `emitContentVars`   | `boolean`                                                                         | `true`      | Publishes the surface's color (`--vx-backdrop`) and matching neutral fills (`--vx-fill-*`) for nested content, and the full color set on solid and inverted fills. Set to `false` on leaf controls that hold no nested components |
| `elevated`          | `boolean`                                                                         | `true`      | Casts the elevation shadow of its tier. Set to `false` on one part of a larger surface that casts the shadow for all of its parts                                                                                                 |
| `distinct`          | `boolean`                                                                         | `undefined` | Keeps a neutral soft fill visible on a surface of the same color. Set it on small parts, such as buttons, chips, and badges, that have to stand out from the card they are placed on                                              |
| `as`                | `\| "div" \| "section" \| "article" \| "header" \| "footer" \| "nav" \| "main...` | `"div"`     | Semantic host element tag rendered on web platforms                                                                                                                                                                               |
| `className`         | `string`                                                                          | `undefined` | Optional CSS class name forwarded on web renderers                                                                                                                                                                                |
| `style`             | `CSSProperties \| Record<string, unknown>`                                        | `undefined` | Inline style overrides merged onto the root element                                                                                                                                                                               |
| `role`              | `string`                                                                          | `undefined` | Explicit `ARIA` role override for the root element                                                                                                                                                                                |
| `ariaLabel`         | `string`                                                                          | `undefined` | Accessible label exposed to assistive technologies                                                                                                                                                                                |
| `ariaLabelledBy`    | `string`                                                                          | `undefined` | Identifier of the element that labels this control                                                                                                                                                                                |
| `ariaDescribedBy`   | `string`                                                                          | `undefined` | Identifier of the element that describes this control                                                                                                                                                                             |
| `ariaErrorMessage`  | `string`                                                                          | `undefined` | Configures aria error message behavior                                                                                                                                                                                            |
| `ariaInvalid`       | `boolean`                                                                         | `undefined` | Configures aria invalid behavior                                                                                                                                                                                                  |
| `id`                | `string`                                                                          | `undefined` | Explicit element identifier used for label association and DOM targeting                                                                                                                                                          |
| `testID`            | `string`                                                                          | `undefined` | Stable `data-testid` selector for automated tests                                                                                                                                                                                 |
| `ref`               | `Ref<unknown>`                                                                    | `undefined` | Forwarded reference to the underlying host element                                                                                                                                                                                |
| `children`          | `ReactNode`                                                                       | `undefined` | Nested content rendered inside the component                                                                                                                                                                                      |

_Source: `packages/ui/src/surface/components/surface-frame/types/surface_frame_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `SurfaceFrameModel` and behavior in `SurfaceFrameController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.focusRing`, `config.interaction.hover`, `config.motion`, `config.motion.durationScale`, `config.motion.reducedMotion`, `config.surface.elevation` from the active `VolouxProvider` context.
- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
