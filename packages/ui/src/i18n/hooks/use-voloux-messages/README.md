# `useVolouxMessages`

Returns the active locale tag and localized UI message bundle from `VolouxI18nProvider`. Exported from `@voloux/ui/i18n`.

## Usage

```tsx
import { useVolouxMessages } from "@voloux/ui/i18n";

export function Example({ onClose }: { readonly onClose: () => void }) {
  const { messages } = useVolouxMessages();
  return (
    <button aria-label={messages.close} onClick={onClose} type="button">
      ×
    </button>
  );
}
```

## Parameters and Return Value

| Parameter    | Type                     | Default | Description                           |
| ------------ | ------------------------ | ------- | ------------------------------------- |
| None         | `void`                   | None    | Takes zero parameters                 |
| Return value | `VolouxI18nContextValue` | None    | Value returned by `useVolouxMessages` |

_Source: `packages/ui/src/i18n/hooks/use-voloux-messages/use_voloux_messages.ts`._

## Responsibilities

- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
