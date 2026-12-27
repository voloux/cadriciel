# `useTactileFeedback`

Combines haptic impulses and tactile audio feedback under active `VolouxConfig` interaction preferences. Exported from `@voloux/ui`.

## Usage

```tsx
import { useTactileFeedback } from "@voloux/ui";

export function Example({ onAdd }: { readonly onAdd: () => void }) {
  // Vibrates or clicks as `interaction.haptics` and `interaction.audio` say.
  const { trigger } = useTactileFeedback();
  return (
    <button
      onClick={() => {
        trigger("success");
        onAdd();
      }}
      type="button"
    >
      Add to cart
    </button>
  );
}
```

## Parameters and Return Value

| Parameter    | Type                    | Default | Description                            |
| ------------ | ----------------------- | ------- | -------------------------------------- |
| None         | `void`                  | None    | Takes zero parameters                  |
| Return value | `TactileFeedbackResult` | None    | Value returned by `useTactileFeedback` |

_Source: `packages/ui/src/hooks/use-tactile-feedback/use_tactile_feedback.ts`._

## Responsibilities

- **Configuration integration:** Reads `config.interaction.audio`, `config.interaction.haptics` from the active `VolouxProvider` context.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
