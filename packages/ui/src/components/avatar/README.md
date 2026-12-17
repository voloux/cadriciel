# `Avatar`

`Avatar` renders a user identity badge supporting portrait images, deterministic initials fallbacks, semantic color tones, presence dots, and story rings. Exported from `@voloux/ui` and `@voloux/ui/media`.

## Usage

```tsx
import { Avatar } from "@voloux/ui/media";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <Avatar />
    </VolouxProvider>
  );
}
```

## Props

| Name         | Type             | Default     | Description                                                              |
| ------------ | ---------------- | ----------- | ------------------------------------------------------------------------ |
| `src`        | `string`         | `undefined` | Source URL for media or avatar imagery                                   |
| `alt`        | `string`         | `undefined` | Alternative text describing the image for screen readers                 |
| `name`       | `string`         | `undefined` | Form field or icon identifier name                                       |
| `size`       | `AvatarSize`     | `undefined` | Control sizing step scaled by active geometry density                    |
| `shape`      | `AvatarShape`    | `undefined` | Corner geometry override (`rounded`, `pill`, or `sharp`)                 |
| `tone`       | `SemanticTone`   | `undefined` | Semantic color ramp applied to background, border, and foreground tokens |
| `presence`   | `AvatarPresence` | `undefined` | Configures presence behavior                                             |
| `pulse`      | `boolean`        | `undefined` | Configures pulse behavior                                                |
| `storyRing`  | `boolean`        | `undefined` | Configures story ring behavior                                           |
| `decorative` | `boolean`        | `undefined` | Configures decorative behavior                                           |
| `ariaLabel`  | `string`         | `undefined` | Accessible label exposed to assistive technologies                       |
| `id`         | `string`         | `undefined` | Explicit element identifier used for label association and DOM targeting |
| `testId`     | `string`         | `undefined` | Stable `data-testid` selector for automated tests                        |
| `style`      | `PrimitiveStyle` | `undefined` | Inline style overrides merged onto the root element                      |
| `ref`        | `Ref<unknown>`   | `undefined` | Forwarded reference to the underlying host element                       |

_Source: `packages/ui/src/components/avatar/types/avatar_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `AvatarModel`, behavior in `AvatarController`, and style resolution in `AvatarStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.avatar`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.roles`, `config.typography.weights` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="status"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
