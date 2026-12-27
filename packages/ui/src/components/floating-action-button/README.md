# `FloatingActionButton`

`FloatingActionButton` renders a prominent floating primary action button supporting extended labels, scroll-collapsed compaction, and expandable speed-dial action menus. Exported from `@voloux/ui` and `@voloux/ui/actions`.

## Usage

```tsx
import { FloatingActionButton } from "@voloux/ui/actions";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <FloatingActionButton icon="plus" />
    </VolouxProvider>
  );
}
```

## Props

| Name                 | Type                                    | Default                           | Description                                                                 |
| -------------------- | --------------------------------------- | --------------------------------- | --------------------------------------------------------------------------- |
| `icon`               | `ReactNode`                             | Required                          | Icon name or custom node displayed inside the control                       |
| `label`              | `string`                                | `undefined`                       | Visible text label associated with the control                              |
| `extended`           | `boolean`                               | `undefined`                       | Configures extended behavior                                                |
| `collapsed`          | `boolean`                               | `undefined`                       | Configures collapsed behavior                                               |
| `actions`            | `readonly FloatingActionButtonAction[]` | `[]`                              | Action button descriptors rendered in the bar or sheet                      |
| `position`           | `FloatingActionButtonPosition`          | `"bottom-end"`                    | Configures position behavior                                                |
| `tone`               | `SemanticTone`                          | `"brand"`                         | Semantic color ramp applied to background, border, and foreground tokens    |
| `emphasis`           | `SurfaceEmphasis`                       | `config.defaults.button.emphasis` | Surface emphasis tier controlling fill, border, and elevation weight        |
| `loading`            | `boolean`                               | `undefined`                       | Displays loading feedback and suppresses duplicate activation while pending |
| `disabled`           | `boolean`                               | `undefined`                       | Disables interaction and applies muted visual styling when `true`           |
| `accessibleDisabled` | `boolean`                               | `undefined`                       | Keeps the disabled control focusable via `aria-disabled`                    |
| `onPress`            | `(() => void)`                          | `undefined`                       | Callback invoked on primary pointer click or keyboard activation            |
| `ariaLabel`          | `string`                                | Derived                           | Accessible label exposed to assistive technologies                          |
| `id`                 | `string`                                | `undefined`                       | Explicit element identifier used for label association and DOM targeting    |
| `testId`             | `string`                                | `undefined`                       | Stable `data-testid` selector for automated tests                           |
| `style`              | `PrimitiveStyle`                        | `undefined`                       | Inline style overrides merged onto the root element                         |

_Source: `packages/ui/src/components/floating-action-button/types/floating_action_button_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `FloatingActionButtonModel`, behavior in `FloatingActionButtonController`, and style resolution in `FabPositionStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.button`, `config.defaults.sheet`, `config.interaction.focusRing`, `config.interaction.haptics`, `config.interaction.hover`, `config.interaction.press` from the active `VolouxProvider` context.
- **Layout:** Actions that find no room in a low window go on in another column, or scroll if the window is narrow as well.
- **Accessibility and keyboard support:** Automatically exposes `role="menu"`. The arrow keys, `Home`, and `End` lead to the actions, and `Escape` closes them, wherever the focus is.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
