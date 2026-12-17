# `Chip`

`Chip` renders a compact interactive token supporting filter toggles, single choices, removable input tags, and status indicators. Exported from `@voloux/ui` and `@voloux/ui/feedback`.

## Usage

```tsx
import { Chip } from "@voloux/ui/feedback";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <Chip label="Label" />
    </VolouxProvider>
  );
}
```

## Props

| Name                 | Type             | Default                             | Description                                                              |
| -------------------- | ---------------- | ----------------------------------- | ------------------------------------------------------------------------ |
| `label`              | `string`         | Required                            | Visible text label associated with the control                           |
| `variant`            | `ChipVariant`    | `"filter"`                          | Visual layout variant for the component                                  |
| `selected`           | `boolean`        | `undefined`                         | Marks the element as actively selected                                   |
| `tone`               | `SemanticTone`   | Derived                             | Semantic color ramp applied to background, border, and foreground tokens |
| `disabled`           | `boolean`        | `undefined`                         | Disables interaction and applies muted visual styling when `true`        |
| `accessibleDisabled` | `boolean`        | `undefined`                         | Keeps the disabled control focusable via `aria-disabled`                 |
| `leadingIcon`        | `ReactNode`      | `undefined`                         | Icon node rendered before the primary label                              |
| `onPress`            | `(() => void)`   | `undefined`                         | Callback invoked on primary pointer click or keyboard activation         |
| `onRemove`           | `(() => void)`   | `undefined`                         | Callback invoked on remove                                               |
| `removeAriaLabel`    | `string`         | `formatMessage(messages.removeItem` | Configures remove aria label behavior                                    |
| `ariaLabel`          | `string`         | `props.label`                       | Accessible label exposed to assistive technologies                       |
| `id`                 | `string`         | `undefined`                         | Explicit element identifier used for label association and DOM targeting |
| `testId`             | `string`         | `undefined`                         | Stable `data-testid` selector for automated tests                        |
| `style`              | `PrimitiveStyle` | `undefined`                         | Inline style overrides merged onto the root element                      |

_Source: `packages/ui/src/components/chip/types/chip_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `ChipModel` and behavior in `ChipController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.focusRing`, `config.interaction.hover`, `config.interaction.press`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.roles` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="status"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
