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
| `size`            | `number`            | `undefined` | Control sizing step scaled by active geometry density                    |
| `errorCorrection` | `QrErrorCorrection` | `undefined` | Configures error correction behavior                                     |
| `rounded`         | `boolean`           | `undefined` | Configures rounded behavior                                              |
| `logo`            | `ReactNode`         | `undefined` | Configures logo behavior                                                 |
| `foregroundColor` | `string`            | `undefined` | Configures foreground color behavior                                     |
| `backgroundColor` | `string`            | `undefined` | Configures background color behavior                                     |
| `quietZone`       | `number`            | `undefined` | Configures quiet zone behavior                                           |
| `ariaLabel`       | `string`            | `undefined` | Accessible label exposed to assistive technologies                       |
| `id`              | `string`            | `undefined` | Explicit element identifier used for label association and DOM targeting |
| `testId`          | `string`            | `undefined` | Stable `data-testid` selector for automated tests                        |
| `style`           | `PrimitiveStyle`    | `undefined` | Inline style overrides merged onto the root element                      |
| `ref`             | `Ref<unknown>`      | `undefined` | Forwarded reference to the underlying host element                       |

_Source: `packages/ui/src/components/qr-code/types/qr_code_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `QrCodeModel`, behavior in `QrCodeController`, and style resolution in `QrCodeStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.typography.fontFamily`, `config.typography.roles` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="alert"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
