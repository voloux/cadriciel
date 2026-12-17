# `SkipLink`

`SkipLink` renders a visually hidden keyboard bypass link that appears on focus to jump directly to a target page landmark. Exported from `@voloux/ui` and `@voloux/ui/navigation`.

## Usage

```tsx
import { SkipLink } from "@voloux/ui/navigation";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <SkipLink />
    </VolouxProvider>
  );
}
```

## Props

| Name       | Type             | Default                  | Description                                                              |
| ---------- | ---------------- | ------------------------ | ------------------------------------------------------------------------ |
| `ref`      | `Ref<unknown>`   | `undefined`              | Forwarded reference to the underlying host element                       |
| `targetId` | `string`         | `"main"`                 | Configures target id behavior                                            |
| `label`    | `string`         | `messages.skipToContent` | Visible text label associated with the control                           |
| `onPress`  | `(() => void)`   | `undefined`              | Callback invoked on primary pointer click or keyboard activation         |
| `id`       | `string`         | `undefined`              | Explicit element identifier used for label association and DOM targeting |
| `testId`   | `string`         | `undefined`              | Stable `data-testid` selector for automated tests                        |
| `style`    | `PrimitiveStyle` | `undefined`              | Inline style overrides merged onto the root element                      |

_Source: `packages/ui/src/components/skip-link/types/skip_link_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `SkipLinkModel`, behavior in `SkipLinkController`, and style resolution in `SkipLinkStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.focusRing`, `config.layout.zIndex`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.roles`, `config.typography.weights` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
