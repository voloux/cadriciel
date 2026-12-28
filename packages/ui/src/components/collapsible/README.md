# `Collapsible`

`Collapsible` renders a single-section disclosure container that expands or collapses secondary content with optional `DOM` persistence. Exported from `@voloux/ui` and `@voloux/ui/collections`.

## Usage

```tsx
import { Collapsible } from "@voloux/ui/collections";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <Collapsible trigger={<button type="button">Open</button>}>Content</Collapsible>
    </VolouxProvider>
  );
}
```

## Props

| Name           | Type                        | Default     | Description                                                              |
| -------------- | --------------------------- | ----------- | ------------------------------------------------------------------------ |
| `open`         | `boolean`                   | `undefined` | Controlled open visibility state                                         |
| `defaultOpen`  | `boolean`                   | `undefined` | Initial open state for uncontrolled usage                                |
| `onOpenChange` | `((open: boolean) => void)` | `undefined` | Callback invoked when open state changes, with `OpenChangeDetails`       |
| `keepMounted`  | `boolean`                   | `undefined` | Configures keep mounted behavior                                         |
| `disabled`     | `boolean`                   | `undefined` | Disables interaction and applies muted visual styling when `true`        |
| `trigger`      | `ReactNode`                 | Required    | Button, or content that becomes a header with a chevron                  |
| `children`     | `ReactNode`                 | `undefined` | Nested content rendered inside the component                             |
| `ariaExpanded` | `boolean`                   | `undefined` | Expanded state announced for disclosure triggers                         |
| `ariaLabel`    | `string`                    | `undefined` | Accessible label exposed to assistive technologies                       |
| `id`           | `string`                    | `undefined` | Explicit element identifier used for label association and DOM targeting |
| `testId`       | `string`                    | `undefined` | Stable `data-testid` selector for automated tests                        |
| `style`        | `PrimitiveStyle`            | `undefined` | Inline style overrides merged onto the root element                      |
| `ref`          | `Ref<unknown>`              | `undefined` | Forwarded reference to the underlying host element                       |

_Source: `packages/ui/src/components/collapsible/types/collapsible_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `CollapsibleModel`, behavior in `CollapsibleController`, and style resolution in `CollapsibleStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.focusRing`, `config.motion.layoutTransitions`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.roles`, `config.typography.weights` from the active `VolouxProvider` context.
- **Triggers:** A control keeps its look and takes the press itself. Any other content becomes a pressable header with a chevron. A component of your own passes `onPress` on to its control, or `onClick` to a `<button>`.
- **Accessibility and keyboard support:** Automatically exposes `role="region"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
