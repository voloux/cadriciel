# `CopyButton`

`CopyButton` renders an action button that copies static or lazily computed strings to the clipboard and displays transient confirmation or error feedback. Exported from `@voloux/ui` and `@voloux/ui/actions`.

## Usage

```tsx
import { CopyButton } from "@voloux/ui/actions";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <CopyButton value="example" />
    </VolouxProvider>
  );
}
```

## Props

| Name          | Type                                          | Default                                    | Description                                                              |
| ------------- | --------------------------------------------- | ------------------------------------------ | ------------------------------------------------------------------------ |
| `value`       | `string \| (() => string \| Promise<string>)` | Required                                   | Controlled value of the component                                        |
| `cooldownMs`  | `number`                                      | `CopyButtonController.DEFAULT_COOLDOWN_MS` | Configures cooldown ms behavior                                          |
| `label`       | `string`                                      | `undefined`                                | Visible text label associated with the control                           |
| `copiedLabel` | `string`                                      | `undefined`                                | Configures copied label behavior                                         |
| `errorLabel`  | `string`                                      | `undefined`                                | Configures error label behavior                                          |
| `size`        | `ButtonSize`                                  | `"md"`                                     | Control sizing step scaled by active geometry density                    |
| `emphasis`    | `SurfaceEmphasis`                             | `config.defaults.button.emphasis`          | Surface emphasis tier controlling fill, border, and elevation weight     |
| `tone`        | `SemanticTone`                                | `"neutral"`                                | Semantic color ramp applied to background, border, and foreground tokens |
| `disabled`    | `boolean`                                     | `undefined`                                | Disables interaction and applies muted visual styling when `true`        |
| `onCopy`      | `((copiedValue: string) => void)`             | `undefined`                                | Callback invoked on copy                                                 |
| `onError`     | `((error: unknown) => void)`                  | `undefined`                                | Callback invoked on error                                                |
| `ariaLabel`   | `string`                                      | `iconOnlyLabel`                            | Accessible label exposed to assistive technologies                       |
| `id`          | `string`                                      | `undefined`                                | Explicit element identifier used for label association and DOM targeting |
| `testId`      | `string`                                      | `undefined`                                | Stable `data-testid` selector for automated tests                        |
| `style`       | `PrimitiveStyle`                              | `undefined`                                | Inline style overrides merged onto the root element                      |
| `ref`         | `Ref<unknown>`                                | `undefined`                                | Forwarded reference to the underlying host element                       |

_Source: `packages/ui/src/components/copy-button/types/copy_button_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `CopyButtonModel` and behavior in `CopyButtonController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.button`, `config.interaction.focusRing`, `config.interaction.haptics`, `config.interaction.hover`, `config.interaction.press`, `config.motion.durationScale` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="status"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
