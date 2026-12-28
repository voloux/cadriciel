# `useHaptics`

Dispatches platform-appropriate haptic feedback patterns scaled by `config.interaction.haptics`. Exported from `@voloux/ui/motion`.

## Usage

```tsx
import { useHaptics } from "@voloux/ui/motion";
import { useVolouxConfig } from "@voloux/ui/surface";

export function Example({ onDelete }: { readonly onDelete: () => void }) {
  const config = useVolouxConfig();
  const haptics = useHaptics(config.interaction.haptics);
  return (
    <button
      onClick={() => {
        haptics.trigger("warningError");
        onDelete();
      }}
      type="button"
    >
      Delete
    </button>
  );
}
```

## Parameters and Return Value

| Parameter    | Type                                                            | Default      | Description                               |
| ------------ | --------------------------------------------------------------- | ------------ | ----------------------------------------- |
| `options`    | `HapticsOptions \| "none" \| "subtle" \| "standard" \| "crisp"` | `"standard"` | Configuration options object for the hook |
| Return value | `HapticsController`                                             | None         | Value returned by `useHaptics`            |

_Source: `packages/ui/src/motion/hooks/use-haptics/use_haptics.web.ts`._

## Responsibilities

- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
