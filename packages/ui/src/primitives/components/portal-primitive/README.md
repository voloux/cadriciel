# `PortalPrimitive`

`PortalPrimitive` renders a cross-platform low-level primitive for `@voloux/ui`. Exported from `@voloux/ui/primitives`.

## Usage

```tsx
import { PortalPrimitive } from "@voloux/ui/primitives";

export function Example() {
  return <PortalPrimitive>Content</PortalPrimitive>;
}
```

## Props

| Name             | Type           | Default     | Description                                                                                                                                                                                                                                                 |
| ---------------- | -------------- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `disabled`       | `boolean`      | `undefined` | Disables interaction and applies muted visual styling when `true`                                                                                                                                                                                           |
| `containerId`    | `string`       | `undefined` | Configures container id behavior                                                                                                                                                                                                                            |
| `visible`        | `boolean`      | `true`      | Configures visible behavior                                                                                                                                                                                                                                 |
| `layer`          | `number`       | `undefined` | The z-index this overlay's content is positioned at (for example `layout.zIndex.modal`). Portals nested inside it are lifted to at least this layer, so a menu, popover, or tooltip opened from within a dialog is never hidden behind the dialog. Web only |
| `useTopLayer`    | `boolean`      | `undefined` | When true (default, subject to `config.layout.topLayer`), promotes the portal root to the browser Top Layer via `popover="manual"` when supported, with deterministic fixed-stacking fallback                                                               |
| `ssrInline`      | `boolean`      | `undefined` | When true, renders portal children inline during `SSR` before client hydration mounts the portal target. Defaults to true for backwards compatibility                                                                                                       |
| `onRequestClose` | `(() => void)` | `undefined` | Callback invoked on request close                                                                                                                                                                                                                           |
| `children`       | `ReactNode`    | `null`      | Nested content rendered inside the component                                                                                                                                                                                                                |

_Source: `packages/ui/src/primitives/components/portal-primitive/types/portal_primitive_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `PortalPrimitiveModel` and behavior in `PortalPrimitiveController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.geometry.density`, `config.layout.direction`, `config.layout.scrollbar`, `config.layout.topLayer` from the active `VolouxProvider` context.
- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
