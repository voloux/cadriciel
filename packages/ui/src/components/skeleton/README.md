# `Skeleton`

`Skeleton` renders an animated content placeholder supporting multi-line text, circular avatars, rectangular media blocks, and loaded content transitions. Exported from `@voloux/ui` and `@voloux/ui/feedback`.

## Usage

```tsx
import { Skeleton } from "@voloux/ui/feedback";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <Skeleton>Content</Skeleton>
    </VolouxProvider>
  );
}
```

## Props

| Name         | Type               | Default         | Description                                                              |
| ------------ | ------------------ | --------------- | ------------------------------------------------------------------------ |
| `variant`    | `SkeletonVariant`  | `"rect"`        | Visual layout variant for the component                                  |
| `lines`      | `number`           | `undefined`     | Configures lines behavior                                                |
| `width`      | `number \| string` | `defaultWidth`  | Configures width behavior                                                |
| `height`     | `number \| string` | `defaultHeight` | Configures height behavior                                               |
| `loaded`     | `boolean`          | `undefined`     | Configures loaded behavior                                               |
| `ariaHidden` | `boolean`          | `true`          | Hides decorative content from the accessibility tree when `true`         |
| `children`   | `ReactNode`        | `undefined`     | Nested content rendered inside the component                             |
| `id`         | `string`           | `undefined`     | Explicit element identifier used for label association and DOM targeting |
| `testId`     | `string`           | `undefined`     | Stable `data-testid` selector for automated tests                        |
| `style`      | `PrimitiveStyle`   | `undefined`     | Inline style overrides merged onto the root element                      |

_Source: `packages/ui/src/components/skeleton/types/skeleton_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `SkeletonModel` and behavior in `SkeletonController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.motion.pauseOffscreenAnimations`, `config.motion.reducedMotion` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
