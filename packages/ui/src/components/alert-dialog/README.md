# `AlertDialog`

`AlertDialog` renders an interruptive confirmation dialog for irreversible or high-impact decisions with semantic tone emphasis. Exported from `@voloux/ui` and `@voloux/ui/overlays`.

## Usage

```tsx
import { AlertDialog } from "@voloux/ui/overlays";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <AlertDialog title="Title">Content</AlertDialog>
    </VolouxProvider>
  );
}
```

## Props

| Name                | Type                                                     | Default                              | Description                                                                     |
| ------------------- | -------------------------------------------------------- | ------------------------------------ | ------------------------------------------------------------------------------- |
| `open`              | `boolean`                                                | `undefined`                          | Controlled open visibility state                                                |
| `defaultOpen`       | `boolean`                                                | `undefined`                          | Initial open state for uncontrolled usage                                       |
| `onOpenChange`      | `((open: boolean, details?: OpenChangeDetails) => void)` | `undefined`                          | Callback invoked when open state changes, with `OpenChangeDetails`              |
| `title`             | `ReactNode`                                              | Required                             | Primary heading content displayed in the header region                          |
| `description`       | `ReactNode`                                              | `undefined`                          | Secondary explanatory text paired with the primary label or title               |
| `consequence`       | `ReactNode`                                              | `undefined`                          | Optional explicit consequence description slot for destructive actions          |
| `confirmPhrase`     | `string`                                                 | `undefined`                          | Optional phrase the user must type verbatim before the confirm action activates |
| `confirmInputLabel` | `string`                                                 | ``Type "${confirmPhrase`             | Configures confirm input label behavior                                         |
| `confirmLabel`      | `string`                                                 | `messages.confirm`                   | Configures confirm label behavior                                               |
| `cancelLabel`       | `string`                                                 | `messages.cancel`                    | Configures cancel label behavior                                                |
| `confirmDisabled`   | `boolean`                                                | `undefined`                          | Configures confirm disabled behavior                                            |
| `confirmLoading`    | `boolean`                                                | `undefined`                          | Configures confirm loading behavior                                             |
| `backdropBlur`      | `boolean`                                                | `config.defaults.sheet.backdropBlur` | Enables or disables backdrop blur on the overlay scrim                          |
| `tone`              | `SemanticTone`                                           | `"danger"`                           | Semantic color ramp applied to background, border, and foreground tokens        |
| `initialFocusRef`   | `RefObject<unknown>`                                     | Derived                              | Reference receiving focus immediately after the overlay opens                   |
| `finalFocusRef`     | `RefObject<unknown>`                                     | `undefined`                          | Reference receiving focus restoration after the overlay closes                  |
| `onConfirm`         | `(() => void)`                                           | `undefined`                          | Callback invoked when the confirmation action completes                         |
| `onCancel`          | `(() => void)`                                           | `undefined`                          | Callback invoked when the action is canceled                                    |
| `portalDisabled`    | `boolean`                                                | `undefined`                          | Renders overlay content inline instead of portaling to the document body        |
| `id`                | `string`                                                 | `undefined`                          | Explicit element identifier used for label association and DOM targeting        |
| `testId`            | `string`                                                 | `undefined`                          | Stable `data-testid` selector for automated tests                               |
| `style`             | `PrimitiveStyle`                                         | `undefined`                          | Inline style overrides merged onto the root element                             |
| `children`          | `ReactNode`                                              | `undefined`                          | Nested content rendered inside the component                                    |

_Source: `packages/ui/src/components/alert-dialog/types/alert_dialog_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `AlertDialogModel`, behavior in `AlertDialogController`, and style resolution in `AlertDialogToneIconStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.button`, `config.defaults.sheet`, `config.defaults.tokens`, `config.interaction.focusRing`, `config.interaction.haptics`, `config.interaction.press`, `config.layout.safeArea` from the active `VolouxProvider` context.
- **Layout:** Stays inside the window and out of its notch. A longer text scrolls above the buttons. `width`, `minWidth`, `maxWidth`, and margins in `style` size the dialog, every other style shapes its panel.
- **Accessibility and keyboard support:** Automatically exposes `role="alertdialog"`. A text that scrolls takes the focus, so that the arrow keys reach all of it.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
