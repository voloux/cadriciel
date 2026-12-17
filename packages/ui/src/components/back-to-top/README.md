# `BackToTop`

`BackToTop` renders a floating return-to-top action with an optional radial scroll-progress indicator and threshold visibility. Exported from `@voloux/ui` and `@voloux/ui/navigation`.

## Usage

```tsx
import { BackToTop } from "@voloux/ui/navigation";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <BackToTop />
    </VolouxProvider>
  );
}
```

## Props

| Name        | Type             | Default         | Description                                                              |
| ----------- | ---------------- | --------------- | ------------------------------------------------------------------------ |
| `ref`       | `Ref<unknown>`   | `undefined`     | Forwarded reference to the underlying host element                       |
| `visible`   | `boolean`        | `undefined`     | Configures visible behavior                                              |
| `progress`  | `number`         | `undefined`     | Configures progress behavior                                             |
| `onPress`   | `(() => void)`   | `undefined`     | Callback invoked on primary pointer click or keyboard activation         |
| `ariaLabel` | `string`         | `"Back to top"` | Accessible label exposed to assistive technologies                       |
| `disabled`  | `boolean`        | `undefined`     | Disables interaction and applies muted visual styling when `true`        |
| `id`        | `string`         | `undefined`     | Explicit element identifier used for label association and DOM targeting |
| `testId`    | `string`         | `undefined`     | Stable `data-testid` selector for automated tests                        |
| `style`     | `PrimitiveStyle` | `undefined`     | Inline style overrides merged onto the root element                      |

_Source: `packages/ui/src/components/back-to-top/types/back_to_top_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `BackToTopModel`, behavior in `BackToTopController`, and style resolution in `BackToTopStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.haptics`, `config.interaction.hover`, `config.interaction.press`, `config.layout.safeArea`, `config.layout.zIndex`, `config.motion.reducedMotion` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
