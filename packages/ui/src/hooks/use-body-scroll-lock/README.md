# `useBodyScrollLock`

Acquires and releases a reference-counted document scroll lock while modal overlays remain mounted. Internal hook located at `packages/ui/src/hooks/use-body-scroll-lock`.

## Usage

```tsx
import { useBodyScrollLock } from "./index.js";

/** The page behind the dialog stays where it is. */
export function Example({ isOpen }: { readonly isOpen: boolean }) {
  useBodyScrollLock(isOpen);
  return isOpen ? <div role="dialog">Delete this project?</div> : null;
}
```

## Parameters and Return Value

| Parameter    | Type      | Default  | Description                                       |
| ------------ | --------- | -------- | ------------------------------------------------- |
| `locked`     | `boolean` | Required | Enables or releases the document body scroll lock |
| Return value | `void`    | None     | Value returned by `useBodyScrollLock`             |

_Source: `packages/ui/src/hooks/use-body-scroll-lock/use_body_scroll_lock.ts`._

## Responsibilities

- **Text fields on phones:** Safari on iPhones and iPads moves the page to show a text field above the on-screen keyboard, also a locked page. The lock moves it back when the keyboard has closed or the dialog returns the focus. Where the app itself scrolls to in the meantime stays.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
