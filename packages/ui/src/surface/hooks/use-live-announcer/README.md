# `useLiveAnnouncer`

Returns the `announce` helper connected to the root `LiveAnnouncerRegion` for screen-reader status updates. Exported from `@voloux/ui/surface`.

## Usage

```tsx
import { Button } from "@voloux/ui";
import { useLiveAnnouncer } from "@voloux/ui/surface";

export function Example({ onSave }: { readonly onSave: () => void }) {
  const { announce } = useLiveAnnouncer();
  return (
    <Button
      onPress={() => {
        onSave();
        announce("Draft saved");
      }}
    >
      Save draft
    </Button>
  );
}
```

## Parameters and Return Value

| Parameter    | Type   | Default | Description                          |
| ------------ | ------ | ------- | ------------------------------------ |
| None         | `void` | None    | Takes zero parameters                |
| Return value | ``     | None    | Value returned by `useLiveAnnouncer` |

_Source: `packages/ui/src/surface/hooks/use-live-announcer/use_live_announcer.ts`._

## Responsibilities

- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
