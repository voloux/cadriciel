# `VideoPlayer`

`VideoPlayer` renders an accessible video player with poster frames, timeline scrubbing, mute and closed-caption toggles, and playback speed controls. Exported from `@voloux/ui` and `@voloux/ui/media`.

## Usage

```tsx
import { VideoPlayer } from "@voloux/ui/media";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <VideoPlayer src="https://example.com/media.png" />
    </VolouxProvider>
  );
}
```

## Props

| Name                   | Type                                 | Default     | Description                                                              |
| ---------------------- | ------------------------------------ | ----------- | ------------------------------------------------------------------------ |
| `src`                  | `string`                             | Required    | Source URL for media or avatar imagery                                   |
| `poster`               | `string`                             | `undefined` | Configures poster behavior                                               |
| `title`                | `string`                             | `undefined` | Primary heading content displayed in the header region                   |
| `durationSec`          | `number`                             | `undefined` | Configures duration sec behavior                                         |
| `initialTimeSec`       | `number`                             | `undefined` | Where the video starts; a new `src` without a new time starts at 0       |
| `captionsEnabled`      | `boolean`                            | `undefined` | Whether the captions are switched on                                     |
| `captionText`          | `string`                             | `undefined` | Caption to show right now, for an app that times its captions itself     |
| `captionsSrc`          | `string`                             | `undefined` | URL of a WebVTT file, whose captions the player shows when they are due  |
| `captionsLabel`        | `string`                             | `undefined` | Name of the captions, such as their language                             |
| `captionsLang`         | `string`                             | `undefined` | Language code of the captions                                            |
| `playbackRate`         | `number`                             | `undefined` | Configures playback rate behavior                                        |
| `muted`                | `boolean`                            | `undefined` | Configures muted behavior                                                |
| `onPlayChange`         | `((playing: boolean) => void)`       | `undefined` | Reports each start and stop, also by a headset, a call, or the end       |
| `onTimeChange`         | `((currentTimeSec: number) => void)` | `undefined` | Callback invoked on time change                                          |
| `onMuteChange`         | `((muted: boolean) => void)`         | `undefined` | Callback invoked on mute change                                          |
| `onCaptionsChange`     | `((enabled: boolean) => void)`       | `undefined` | Callback invoked on captions change                                      |
| `onPlaybackRateChange` | `((rate: number) => void)`           | `undefined` | Callback invoked on playback rate change                                 |
| `ariaLabel`            | `string`                             | `undefined` | Accessible label exposed to assistive technologies                       |
| `id`                   | `string`                             | `undefined` | Explicit element identifier used for label association and DOM targeting |
| `testId`               | `string`                             | `undefined` | Stable `data-testid` selector for automated tests                        |
| `style`                | `PrimitiveStyle`                     | `undefined` | Inline style overrides merged onto the root element                      |
| `ref`                  | `Ref<unknown>`                       | `undefined` | Forwarded reference to the underlying host element                       |

_Source: `packages/ui/src/components/video-player/types/video_player_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `VideoPlayerModel`, behavior in `VideoPlayerController`, and style resolution in `VideoPlayerStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.focusRing`, `config.interaction.press`, `config.layout.direction`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.roles` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="region"`, `role="slider"`, `role="status"`.
- **Captions:** Draws the captions of `captionsSrc` itself, above the controls and in the fonts of the configuration, and enlarges them on a wide picture. `captionText` takes their place if both are given. The fullscreen of an iPhone shows nothing but the video, so there the browser draws them.
- **Small pictures:** Keeps the controls in one row. On a narrow player the skip buttons and the volume slider go first (a double tap, the arrow keys, and the timeline skip as well), then the total duration, and last the playback speed. While captions are on, the title gives way to them.
- **Playback from outside:** The button follows a file that a headset, the media keys, a phone call, or the browser starts or stops, and `onPlayChange` reports it once. A browser that refuses to play before the first press counts as a stop, and so does a file that cannot be loaded.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
