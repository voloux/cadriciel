# `useTactileAudio`

Triggers subtle Web Audio tactile click and snap cues governed by `config.interaction.audio`. Exported from `@voloux/ui/motion`.

## Usage

```tsx
import { useTactileAudio } from "@voloux/ui/motion";

export function Example() {
  const result = useTactileAudio();
  return <pre>{String(result !== undefined)}</pre>;
}
```

## Parameters and Return Value

| Parameter    | Type                                                     | Default  | Description                               |
| ------------ | -------------------------------------------------------- | -------- | ----------------------------------------- |
| `options`    | `TactileAudioOptions \| "none" \| "subtle" \| "tactile"` | `"none"` | Configuration options object for the hook |
| Return value | `TactileAudioController`                                 | None     | Value returned by `useTactileAudio`       |

_Source: `packages/ui/src/motion/hooks/use-tactile-audio/use_tactile_audio.web.ts`._

## Responsibilities

- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
