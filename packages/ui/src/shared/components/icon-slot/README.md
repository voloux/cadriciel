# `IconSlot`

`IconSlot` renders a shared internal UI building block for `@voloux/ui`. Internal module consumed by higher-level `@voloux/ui` components.

## Usage

```tsx
import { IconSlot } from "../../index.js";

export function Example() {
  return <IconSlot icon="plus" />;
}
```

## Props

| Name          | Type        | Default     | Description                                           |
| ------------- | ----------- | ----------- | ----------------------------------------------------- |
| `icon`        | `ReactNode` | Required    | Icon name or custom node displayed inside the control |
| `size`        | `number`    | `undefined` | Control sizing step scaled by active geometry density |
| `color`       | `string`    | `undefined` | Configures color behavior                             |
| `strokeWidth` | `number`    | `undefined` | Configures stroke width behavior                      |

_Source: `packages/ui/src/shared/components/icon-slot/types/icon_slot_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `IconSlotModel` and behavior in `IconSlotController` under unidirectional `MVC` layer rules.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
