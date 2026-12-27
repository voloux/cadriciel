# `Icon`

`Icon` renders a first-class cross-platform Bootstrap Icons component bundling all two,078 official glyphs with semantic tone resolution, tokenized size presets, rotation, flip, spin, `RTL` mirroring, and accessible labeling. Exported from `@voloux/ui` and `@voloux/ui/media`.

## Usage

```tsx
import { Icon } from "@voloux/ui/media";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <Icon name="search" />
    </VolouxProvider>
  );
}
```

## Public Exports

| Export           | Role                                |
| ---------------- | ----------------------------------- |
| `Icon`           | Exported runtime symbol from `Icon` |
| `IconController` | Exported runtime symbol from `Icon` |
| `IconModel`      | Exported runtime symbol from `Icon` |

_Source: `packages/ui/src/components/icon/index.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `IconModel` and behavior in `IconController` under unidirectional `MVC` layer rules.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
