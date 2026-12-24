# `useSurfaceContent`

Resolves the theme for content a component draws on its own surface. Solid and inverted surfaces return tokens and a scheme resolved against that surface's fill; every other surface returns the current context unchanged. Exported from `@voloux/ui/surface` and `@voloux/ui`.

`SurfaceFrame` already applies this to its children, so any component nested inside a solid or inverted surface adapts on its own. Use the hook when a component resolves the colors of its own content before rendering the frame.

## Usage

```tsx
import { SurfaceFrame, useSurfaceContent } from "@voloux/ui/surface";

export function PromoStrip() {
  const { activeTokens } = useSurfaceContent({ emphasis: "solid", tone: "brand" });
  return (
    <SurfaceFrame emphasis="solid" tone="brand" padding={16}>
      <span style={{ color: activeTokens.foregroundMuted }}>Free shipping this week</span>
    </SurfaceFrame>
  );
}
```

## Parameters and Return Value

| Parameter        | Type                 | Default     | Description                                                             |
| ---------------- | -------------------- | ----------- | ----------------------------------------------------------------------- |
| `input.tier`     | `SurfaceTier`        | `"base"`    | Tier of the surface the content is drawn on                             |
| `input.emphasis` | `SurfaceEmphasis`    | `"soft"`    | Emphasis of the surface the content is drawn on                         |
| `input.tone`     | `SemanticTone`       | `"neutral"` | Tone of the surface the content is drawn on                             |
| Return value     | `VolouxContextValue` | None        | Current context, or one whose `tokens` and `scheme` suit the solid fill |

_Source: `packages/ui/src/surface/hooks/use-surface-content/use_surface_content.ts`._

## Responsibilities

- **Contrast:** Foreground, muted ink, tone text, borders, and the focus ring are resolved against the surface fill under the active `config.color.contrast` mode.
- **Overlays:** Portaled content and nested providers leave the surface, so they return to the page theme (`SurfaceContentController.resolvePageContext`).
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
