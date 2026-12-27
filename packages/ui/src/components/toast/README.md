# `Toast`

`Toast` renders a transient notification region supporting stacked queues, semantic tones, undo actions, swipe/button dismissal, and auto-dismiss timers. Exported from `@voloux/ui` and `@voloux/ui/feedback`.

## Usage

```tsx
import { Toast } from "@voloux/ui/feedback";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <Toast />
    </VolouxProvider>
  );
}
```

## Props

| Name                | Type                        | Default                          | Description                                                              |
| ------------------- | --------------------------- | -------------------------------- | ------------------------------------------------------------------------ |
| `items`             | `readonly ToastEntry[]`     | `undefined`                      | Collection of data items rendered by the component                       |
| `title`             | `string`                    | `""`                             | Primary heading content displayed in the header region                   |
| `description`       | `string`                    | `""`                             | Secondary explanatory text paired with the primary label or title        |
| `tone`              | `SemanticTone \| "loading"` | `"neutral"`                      | Semantic color ramp applied to background, border, and foreground tokens |
| `position`          | `ToastPosition`             | `config.defaults.toast.position` | Configures position behavior                                             |
| `stacked`           | `boolean`                   | `config.defaults.toast.stacked`  | Configures stacked behavior                                              |
| `hotkey`            | `string`                    | `config.defaults.toast.hotkey`   | Configures hotkey behavior                                               |
| `maxVisible`        | `number`                    | `3`                              | Configures max visible behavior                                          |
| `defaultDurationMs` | `number`                    | `4500`                           | Initial uncontrolled duration ms                                         |
| `actionLabel`       | `string`                    | `undefined`                      | Configures action label behavior                                         |
| `onAction`          | `((id: string) => void)`    | `undefined`                      | Callback invoked on action                                               |
| `dismissible`       | `boolean`                   | `undefined`                      | Configures dismissible behavior                                          |
| `onDismiss`         | `((id: string) => void)`    | `undefined`                      | Callback invoked when an item or panel is dismissed                      |
| `portalDisabled`    | `boolean`                   | `undefined`                      | Renders overlay content inline instead of portaling to the document body |
| `ariaLabel`         | `string`                    | `messages.notificationsRegion`   | Accessible label exposed to assistive technologies                       |
| `id`                | `string`                    | `undefined`                      | Explicit element identifier used for label association and DOM targeting |
| `testId`            | `string`                    | `undefined`                      | Stable `data-testid` selector for automated tests                        |
| `style`             | `PrimitiveStyle`            | `undefined`                      | Inline style overrides merged onto the root element                      |

_Source: `packages/ui/src/components/toast/types/toast_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `ToastModel`, behavior in `ToastController`, and style resolution in `ToastPositionStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.toast`, `config.defaults.tokens`, `config.interaction.focusRing`, `config.layout.safeArea`, `config.layout.zIndex`, `config.motion.reducedMotion`, `config.typography.fontFamily` from the active `VolouxProvider` context.
- **Narrow windows:** Where the text would get too narrow beside the action, the action moves below it.
- **Accessibility and keyboard support:** Automatically exposes `role="region"`.
- **New texts:** Screen readers read out each toast when it appears. A toast that gets another text, such as "Saved" after "Saving", stays for its full time again.
- **Position:** Keeps the same distance to the edges of the window at every width, and stays clear of notches and home indicators unless `config.layout.safeArea` is `"none"`. With `style={{ position: "relative" }}` or `"static"`, the toasts are part of the page.
- **React Native:** The root `VolouxProvider` draws the toasts above the app and above its open dialogs, so everything beside them stays usable.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
