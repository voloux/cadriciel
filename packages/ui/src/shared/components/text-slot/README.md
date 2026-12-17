# `TextSlot`

`TextSlot` renders a shared internal UI building block for `@voloux/ui`. Internal module consumed by higher-level `@voloux/ui` components.

## Usage

```tsx
import { TextSlot } from "../../index.js";

export function Example() {
  return <TextSlot content="Details" />;
}
```

## Props

| Name      | Type             | Default     | Description                                         |
| --------- | ---------------- | ----------- | --------------------------------------------------- |
| `content` | `ReactNode`      | Required    | Floating or panel body content                      |
| `style`   | `PrimitiveStyle` | `undefined` | Inline style overrides merged onto the root element |

_Source: `packages/ui/src/shared/components/text-slot/types/text_slot_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `TextSlotModel` and behavior in `TextSlotController` under unidirectional `MVC` layer rules.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
