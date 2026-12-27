# `PanelContent`

`PanelContent` holds the part of a dialog that scrolls when the window has less room than the dialog needs, between a header and a footer that stay in place. Internal module consumed by higher-level `@voloux/ui` components.

## Usage

```tsx
import { SurfaceFrame } from "@voloux/ui/surface";

import { PanelContent } from "../../index.js";

export function Example() {
  const panelStyle = { display: "flex", flexDirection: "column", maxHeight: 200 } as const;
  return (
    <SurfaceFrame padding={24} style={{ ...panelStyle, overflow: "hidden" }} tier="overlay">
      <PanelContent hasFooter={false} hasHeader={false} panelStyle={{ ...panelStyle, padding: 24 }}>
        Content of any length
      </PanelContent>
    </SurfaceFrame>
  );
}
```

## Public Exports

| Export              | Role                                                                    |
| ------------------- | ----------------------------------------------------------------------- |
| `PanelContent`      | Scrolling part of a panel                                               |
| `PanelContentProps` | Props of `PanelContent`: style and parts of the panel, pointer handlers |

_Source: `packages/ui/src/shared/components/panel-content/index.ts`._

## Responsibilities

- **Layout:** Reaches up to the edges of the panel, and a little into the gap to a header or footer, so that focus rings and shadows at the sides of the content are not cut off. The content itself stays inside the padding of the panel.
- **Accessibility and keyboard support:** Takes the focus while it scrolls and nothing in it can be focused, so that the arrow keys reach all of the content in every browser.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
