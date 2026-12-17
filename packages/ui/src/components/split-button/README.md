# `SplitButton`

`SplitButton` renders a compound action control pairing a primary default button with an adjacent dropdown menu trigger for secondary action variants. Exported from `@voloux/ui` and `@voloux/ui/actions`.

## Usage

```tsx
import { SplitButton } from "@voloux/ui/actions";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <SplitButton label="Label" menuItems={[]} />
    </VolouxProvider>
  );
}
```

## Props

| Name                 | Type                             | Default                           | Description                                                                 |
| -------------------- | -------------------------------- | --------------------------------- | --------------------------------------------------------------------------- |
| `label`              | `string`                         | Required                          | Visible text label associated with the control                              |
| `onPress`            | `(() => void)`                   | `undefined`                       | Callback invoked on primary pointer click or keyboard activation            |
| `menuItems`          | `readonly SplitButtonMenuItem[]` | Required                          | Configures menu items behavior                                              |
| `onSelectMenuItem`   | `((id: string) => void)`         | `undefined`                       | Callback invoked on select menu item                                        |
| `tone`               | `SemanticTone`                   | `"brand"`                         | Semantic color ramp applied to background, border, and foreground tokens    |
| `emphasis`           | `SurfaceEmphasis`                | `config.defaults.button.emphasis` | Surface emphasis tier controlling fill, border, and elevation weight        |
| `size`               | `ButtonSize`                     | `"md"`                            | Control sizing step scaled by active geometry density                       |
| `loading`            | `boolean`                        | `undefined`                       | Displays loading feedback and suppresses duplicate activation while pending |
| `disabled`           | `boolean`                        | `undefined`                       | Disables interaction and applies muted visual styling when `true`           |
| `accessibleDisabled` | `boolean`                        | `undefined`                       | Keeps the disabled control focusable via `aria-disabled`                    |
| `menuAriaLabel`      | `string`                         | `messages.moreActions`            | Configures menu aria label behavior                                         |
| `id`                 | `string`                         | `undefined`                       | Explicit element identifier used for label association and DOM targeting    |
| `testId`             | `string`                         | `undefined`                       | Stable `data-testid` selector for automated tests                           |
| `style`              | `PrimitiveStyle`                 | `undefined`                       | Inline style overrides merged onto the root element                         |

_Source: `packages/ui/src/components/split-button/types/split_button_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `SplitButtonModel` and behavior in `SplitButtonController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.button`, `config.interaction.focusRing`, `config.interaction.haptics`, `config.interaction.menuOpenOnPointerDown`, `config.interaction.press`, `config.layout.zIndex` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="menu"`, `role="menuitem"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
