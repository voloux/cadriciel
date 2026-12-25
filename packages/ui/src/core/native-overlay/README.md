# Core Module: `Native Overlay`

Draws notifications above a React Native app without a window of their own, which would take every touch and close the keyboard. Exported from `@voloux/ui/core`.

## Usage

`VolouxProvider` and `PortalPrimitive` already use this module: content of a `PortalPrimitive` with `passThrough`, such as a `Toast`, floats above the app. Use the outlet in a `Modal` of your own from `react-native`, so that notifications also show above it:

```tsx
import { useContext } from "react";
import { Modal } from "react-native";

import { NativeOverlayContext, NativeOverlayOutlet } from "@voloux/ui/core";

import type { ReactNode } from "react";

export function OwnWindow({ children }: { readonly children: ReactNode }) {
  const overlays = useContext(NativeOverlayContext);
  return (
    <Modal visible>
      {children}
      {overlays !== null ? <NativeOverlayOutlet controller={overlays} isWindow /> : null}
    </Modal>
  );
}
```

## Public Exports

| Export                    | Category      | Role                                                                        |
| ------------------------- | ------------- | --------------------------------------------------------------------------- |
| `NativeOverlayOutlet`     | Component     | Draws the overlays of the app at its place, if no other window is above it  |
| `NativeOverlayContext`    | React context | The controller of the nearest root `VolouxProvider`                         |
| `NativeOverlayController` | Controller    | Shows and hides overlays, and knows which window of the app is the topmost  |
| `NativeOverlayModel`      | Model         | The overlays in the order in which they were shown, and the windows of apps |

_Source: `packages/ui/src/core/native-overlay/index.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `NativeOverlayModel` and behavior in `NativeOverlayController` under unidirectional `MVC` layer rules.
- **The topmost window draws:** A dialog is a window of its own on React Native and covers the page. While one is open, the overlays move into it.
- **Contexts:** Overlays are drawn at the root of the app. `PortalPrimitive` takes the theme, the language, the motion settings, and the adapters for icons, drawings, and the clipboard along. Other React contexts have to be provided around the root `VolouxProvider`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
