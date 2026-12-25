# `AnchorLayerPrimitive`

`AnchorLayerPrimitive` renders a cross-platform low-level primitive for `@voloux/ui`. It shows a panel above everything else and keeps it over the element it is declared in, so that no container cuts the panel off. Exported from `@voloux/ui/primitives`.

## Usage

```tsx
import { AnchorLayerPrimitive, Box } from "@voloux/ui/primitives";

export function Example() {
  return (
    <Box style={{ position: "relative" }}>
      Control
      <AnchorLayerPrimitive>
        <Box style={{ position: "absolute", top: "100%", left: 0, pointerEvents: "auto" }}>
          Panel below the control
        </Box>
      </AnchorLayerPrimitive>
    </Box>
  );
}
```

## Props

| Name             | Type           | Default     | Description                                                                                                                                     |
| ---------------- | -------------- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `sheet`          | `boolean`      | `undefined` | The panel is attached to the edges of the window instead of its parent element                                                                  |
| `passive`        | `boolean`      | `undefined` | The panel only accompanies something outside of it, such as a text box. It stays in the view tree on React Native and leaves the keyboard alone |
| `onRequestClose` | `(() => void)` | `undefined` | Called on React Native when the user presses beside the panel or uses the back button                                                           |
| `children`       | `ReactNode`    | `undefined` | The panel, positioned relative to the parent element of `AnchorLayerPrimitive`                                                                  |

_Source: `packages/ui/src/primitives/components/anchor-layer-primitive/types/anchor_layer_primitive_props.ts`._

## Responsibilities

- **Architecture and state:** Shows the layer and follows the parent element in `AnchorLayerPrimitiveController` under unidirectional `MVC` layer rules.
- **Accessibility and keyboard support:** The panel stays where it is in the document. Focus order, focus traps, inherited styles, and `React` events work as if it were a plain child.
- **Configuration integration:** Reads `config.layout.topLayer` from the active `VolouxProvider` context. With `false`, and in browsers without `popover`, the panel stays in place and its containers may cut it off.
- **Containers around the control:** Marks the panel with `data-vx-anchor-layer`. `NestedEventGuard` from `@voloux/ui/core` recognizes its events by it, which a list row or a dialog around the control leaves alone.
- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
