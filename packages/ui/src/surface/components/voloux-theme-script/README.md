# `VolouxThemeScript`

`VolouxThemeScript` renders a small inline script that puts the color scheme of the visitor on the `<html>` element before the first paint, so that a page from a server does not flash in the wrong colors. It reads the scheme that the app has stored, or else the one of the device. Exported from `@voloux/ui/surface`.

## Usage

```tsx
import { VolouxThemeScript } from "@voloux/ui/surface";

import type { ReactNode } from "react";

export function RootLayout({ children }: { readonly children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <VolouxThemeScript storageKey="my-app-scheme" />
      </head>
      <body>{children}</body>
    </html>
  );
}
```

## Props

| Name            | Type                            | Default            | Description                                                             |
| --------------- | ------------------------------- | ------------------ | ----------------------------------------------------------------------- |
| `storageKey`    | `string`                        | `"voloux-scheme"`  | Key of `localStorage` under which the app keeps `"light"` or `"dark"`   |
| `defaultScheme` | `"system" \| "light" \| "dark"` | `"system"`         | Scheme for visitors without a stored one. `"system"` follows the device |
| `attribute`     | `string`                        | `"data-vx-scheme"` | Attribute of `<html>` that gets the scheme                              |
| `nonce`         | `string`                        | `undefined`        | Nonce for a Content Security Policy that allows only marked scripts     |

_Source: `packages/ui/src/surface/components/voloux-theme-script/types/voloux_theme_script_props.ts`._

## Responsibilities

- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
