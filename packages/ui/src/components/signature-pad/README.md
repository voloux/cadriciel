# `SignaturePad`

`SignaturePad` renders a velocity-sensitive freehand signature capture pad supporting mouse, touch, and stylus input with undo, clear, baseline guide, and `SVG` path export. Exported from `@voloux/ui` and `@voloux/ui/forms`.

## Usage

```tsx
import { SignaturePad } from "@voloux/ui/forms";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <SignaturePad />
    </VolouxProvider>
  );
}
```

## Props

| Name             | Type                                      | Default                             | Description                                                              |
| ---------------- | ----------------------------------------- | ----------------------------------- | ------------------------------------------------------------------------ |
| `width`          | `number`                                  | `400`                               | Configures width behavior                                                |
| `height`         | `number`                                  | `180`                               | Configures height behavior                                               |
| `minStrokeWidth` | `number`                                  | `1.5`                               | Configures min stroke width behavior                                     |
| `maxStrokeWidth` | `number`                                  | `4.5`                               | Configures max stroke width behavior                                     |
| `strokeColor`    | `string`                                  | `schemeTokens.ramps.neutral.step12` | Configures stroke color behavior                                         |
| `showBaseline`   | `boolean`                                 | `undefined`                         | Controls visibility of the baseline                                      |
| `disabled`       | `boolean`                                 | `undefined`                         | Disables interaction and applies muted visual styling when `true`        |
| `invalid`        | `boolean`                                 | `undefined`                         | Applies error tone styling and `aria-invalid` semantics                  |
| `ariaLabel`      | `string`                                  | `"Signature pad"`                   | Accessible label exposed to assistive technologies                       |
| `id`             | `string`                                  | `undefined`                         | Explicit element identifier used for label association and DOM targeting |
| `testId`         | `string`                                  | `undefined`                         | Stable `data-testid` selector for automated tests                        |
| `style`          | `PrimitiveStyle`                          | `undefined`                         | Inline style overrides merged onto the root element                      |
| `onChange`       | `((paths: readonly string[]) => void)`    | `undefined`                         | Callback invoked whenever the active value changes                       |
| `onExport`       | `((svgPaths: readonly string[]) => void)` | `undefined`                         | Callback invoked on export                                               |

_Source: `packages/ui/src/components/signature-pad/types/signature_pad_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `SignaturePadModel` and behavior in `SignaturePadController` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.input`, `config.motion.durationScale`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.roles`, `config.typography.weights` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="application"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
