# `ActionSheet`

`ActionSheet` renders a bottom-anchored action menu for presenting contextual and destructive choices with an explicit cancel action. Exported from `@voloux/ui` and `@voloux/ui/overlays`.

## Usage

```tsx
import { ActionSheet } from "@voloux/ui/overlays";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <ActionSheet actions={[]} />
    </VolouxProvider>
  );
}
```

## Props

| Name                   | Type                                                     | Default     | Description                                                              |
| ---------------------- | -------------------------------------------------------- | ----------- | ------------------------------------------------------------------------ |
| `open`                 | `boolean`                                                | `undefined` | Controlled open visibility state                                         |
| `defaultOpen`          | `boolean`                                                | `undefined` | Initial open state for uncontrolled usage                                |
| `onOpenChange`         | `((open: boolean, details?: OpenChangeDetails) => void)` | `undefined` | Callback invoked when open state changes, with `OpenChangeDetails`       |
| `title`                | `string`                                                 | `undefined` | Primary heading content displayed in the header region                   |
| `message`              | `string`                                                 | `undefined` | Configures message behavior                                              |
| `actions`              | `readonly ActionSheetAction[]`                           | Required    | Action button descriptors rendered in the bar or sheet                   |
| `cancelLabel`          | `string`                                                 | `undefined` | Configures cancel label behavior                                         |
| `onCancel`             | `(() => void)`                                           | `undefined` | Callback invoked when the action is canceled                             |
| `closeOnBackdropPress` | `boolean`                                                | `undefined` | Configures close on backdrop press behavior                              |
| `initialFocusRef`      | `RefObject<unknown>`                                     | `undefined` | Reference receiving focus immediately after the overlay opens            |
| `finalFocusRef`        | `RefObject<unknown>`                                     | `undefined` | Reference receiving focus restoration after the overlay closes           |
| `portalDisabled`       | `boolean`                                                | `undefined` | Renders overlay content inline instead of portaling to the document body |
| `ariaLabel`            | `string`                                                 | `undefined` | Accessible label exposed to assistive technologies                       |
| `id`                   | `string`                                                 | `undefined` | Explicit element identifier used for label association and DOM targeting |
| `testId`               | `string`                                                 | `undefined` | Stable `data-testid` selector for automated tests                        |
| `style`                | `PrimitiveStyle`                                         | `undefined` | Inline style overrides merged onto the root element                      |
| `ref`                  | `Ref<unknown>`                                           | `undefined` | Forwarded reference to the underlying host element                       |

_Source: `packages/ui/src/components/action-sheet/types/action_sheet_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `ActionSheetModel` and behavior in `ActionSheetController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.sheet`, `config.interaction.focusRing`, `config.layout.safeArea`, `config.layout.zIndex`, `config.motion.durationScale`, `config.motion.reducedMotion` from the active `VolouxProvider` context.
- **Layout:** Stays inside the window. A longer list of actions scrolls above the button that cancels.
- **Accessibility and keyboard support:** Automatically exposes `role="dialog"`, `role="group"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
