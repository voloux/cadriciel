# `ActionBar`

`ActionBar` renders a contextual floating toolbar that reveals bulk actions and a selection count whenever one or more items are selected. Exported from `@voloux/ui` and `@voloux/ui/actions`.

## Usage

```tsx
import { ActionBar } from "@voloux/ui/actions";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <ActionBar selectedCount={2} actions={[]} onClear={() => {}} />
    </VolouxProvider>
  );
}
```

## Props

| Name             | Type                          | Default          | Description                                                              |
| ---------------- | ----------------------------- | ---------------- | ------------------------------------------------------------------------ |
| `selectedCount`  | `number`                      | Required         | Configures selected count behavior                                       |
| `actions`        | `readonly ActionBarItem[]`    | Required         | Action button descriptors rendered in the bar or sheet                   |
| `onClear`        | `() => void`                  | Required         | Callback invoked when the clear action empties the value                 |
| `clearLabel`     | `string`                      | `messages.clear` | Configures clear label behavior                                          |
| `selectionLabel` | `((count: number) => string)` | `undefined`      | Configures selection label behavior                                      |
| `emphasis`       | `SurfaceEmphasis`             | `"glass"`        | Surface emphasis tier controlling fill, border, and elevation weight     |
| `tone`           | `SemanticTone`                | `"neutral"`      | Semantic color ramp applied to background, border, and foreground tokens |
| `ariaLabel`      | `string`                      | `"Bulk actions"` | Accessible label exposed to assistive technologies                       |
| `id`             | `string`                      | `undefined`      | Explicit element identifier used for label association and DOM targeting |
| `testId`         | `string`                      | `undefined`      | Stable `data-testid` selector for automated tests                        |
| `style`          | `PrimitiveStyle`              | `undefined`      | Inline style overrides merged onto the root element                      |

_Source: `packages/ui/src/components/action-bar/types/action_bar_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `ActionBarModel` and behavior in `ActionBarController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.focusRing`, `config.interaction.haptics`, `config.layout.safeArea`, `config.layout.zIndex`, `config.motion.durationScale`, `config.typography.fontFamily` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="status"`, `role="toolbar"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
