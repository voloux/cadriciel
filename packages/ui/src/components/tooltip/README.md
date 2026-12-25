# `Tooltip`

`Tooltip` renders a lightweight hover and focus hint displaying concise supplemental labels or keyboard shortcuts around a trigger. Exported from `@voloux/ui` and `@voloux/ui/overlays`.

## Usage

```tsx
import { Tooltip } from "@voloux/ui/overlays";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <Tooltip content="Details">Content</Tooltip>
    </VolouxProvider>
  );
}
```

## Props

| Name             | Type                                                     | Default                      | Description                                                              |
| ---------------- | -------------------------------------------------------- | ---------------------------- | ------------------------------------------------------------------------ |
| `content`        | `ReactNode`                                              | Required                     | Floating or panel body content                                           |
| `placement`      | `FloatingPlacement`                                      | `"top"`                      | Preferred floating placement relative to the anchor element              |
| `open`           | `boolean`                                                | `props.defaultOpen === true` | Controlled open visibility state                                         |
| `defaultOpen`    | `boolean`                                                | `undefined`                  | Initial open state for uncontrolled usage                                |
| `onOpenChange`   | `((open: boolean, details?: OpenChangeDetails) => void)` | `undefined`                  | Callback invoked when open state changes, with `OpenChangeDetails`       |
| `delayMs`        | `number`                                                 | `undefined`                  | Configures delay ms behavior                                             |
| `disabled`       | `boolean`                                                | `undefined`                  | Disables interaction and applies muted visual styling when `true`        |
| `portalDisabled` | `boolean`                                                | `false`                      | Renders overlay content inline instead of portaling to the document body |
| `id`             | `string`                                                 | `undefined`                  | Explicit element identifier used for label association and DOM targeting |
| `testId`         | `string`                                                 | `undefined`                  | Stable `data-testid` selector for automated tests                        |
| `style`          | `PrimitiveStyle`                                         | `undefined`                  | Inline style overrides merged onto the root element                      |
| `children`       | `ReactNode`                                              | `undefined`                  | Nested content rendered inside the component                             |

_Source: `packages/ui/src/components/tooltip/types/tooltip_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `TooltipModel`, behavior in `TooltipController`, and style resolution in `TooltipOriginStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.tooltip`, `config.layout.zIndex`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.roles`, `config.typography.textWrapBody` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="tooltip"`.
- **Touch screens:** Opens while a finger rests on the element, in browsers and on React Native, and closes when it is lifted.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
