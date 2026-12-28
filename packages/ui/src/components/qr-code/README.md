# `QrCode`

`QrCode` renders a vector `QR` code generator supporting `ISO` error-correction levels (L, M, Q, H), rounded modules, custom palettes, quiet zones, and centered brand logos. Exported from `@voloux/ui` and `@voloux/ui/media`.

## Usage

```tsx
import { QrCode } from "@voloux/ui/media";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <QrCode value="example" />
    </VolouxProvider>
  );
}
```

## Props

| Name              | Type                | Default     | Description                                                              |
| ----------------- | ------------------- | ----------- | ------------------------------------------------------------------------ |
| `value`           | `string`            | Required    | Controlled value of the component                                        |
| `size`            | `number`            | `undefined` | Width and height in pixels; it shrinks to fit a narrower container       |
| `errorCorrection` | `QrErrorCorrection` | `"M"`       | How much of the code can be repaired: `L` 7%, `M` 15%, `Q` 25%, `H` 30%  |
| `rounded`         | `boolean`           | `undefined` | Configures rounded behavior                                              |
| `logo`            | `ReactNode`         | `undefined` | Content of a square in the middle, about 24% as wide as the code         |
| `foregroundColor` | `string`            | `undefined` | Configures foreground color behavior                                     |
| `backgroundColor` | `string`            | `undefined` | Configures background color behavior                                     |
| `quietZone`       | `number`            | `4`         | Empty margin around the code, in modules; readers expect 4               |
| `ariaLabel`       | `string`            | `undefined` | Accessible label exposed to assistive technologies                       |
| `id`              | `string`            | `undefined` | Explicit element identifier used for label association and DOM targeting |
| `testId`          | `string`            | `undefined` | Stable `data-testid` selector for automated tests                        |
| `style`           | `PrimitiveStyle`    | `undefined` | Inline style overrides merged onto the root element                      |
| `ref`             | `Ref<unknown>`      | `undefined` | Forwarded reference to the underlying host element                       |

_Source: `packages/ui/src/components/qr-code/types/qr_code_props.ts`._

## Length of the content and logos

A code holds up to 134 bytes. A letter or digit takes one byte, an accented letter two, and most emoji four. Long contents need the room for themselves, so above 106 bytes the level is `L`, above 74 at most `M`, and above 58 at most `Q`. A longer content shows a message instead of a code.

A logo hides a part of the code. With a `logo`, the code therefore always uses the highest level that fits, holds up to 106 bytes, and leaves out as much in the middle as it can repair well. Let the logo fill its square, for example with `width: "100%"`: a larger one hides more than that.

## Responsibilities

- **Architecture and state:** Separates state in `QrCodeModel`, behavior in `QrCodeController`, and style resolution in `QrCodeStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.typography.fontFamily`, `config.typography.roles` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="alert"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
