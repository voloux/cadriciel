# `AvatarGroup`

`AvatarGroup` renders an overlapping cluster of collaborator avatars with fan-apart hover parting, animated overflow popover, live presence indicators, and uniform shape and size controls. Exported from `@voloux/ui` and `@voloux/ui/media`.

## Usage

```tsx
import { AvatarGroup } from "@voloux/ui/media";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <AvatarGroup items={[]} />
    </VolouxProvider>
  );
}
```

## Props

| Name        | Type                         | Default     | Description                                                              |
| ----------- | ---------------------------- | ----------- | ------------------------------------------------------------------------ |
| `items`     | `readonly AvatarGroupItem[]` | Required    | Collection of data items rendered by the component                       |
| `max`       | `number`                     | `undefined` | Maximum allowed numeric value                                            |
| `size`      | `AvatarSize`                 | `undefined` | Control sizing step scaled by active geometry density                    |
| `shape`     | `AvatarShape`                | `undefined` | Corner geometry override (`rounded`, `pill`, or `sharp`)                 |
| `ariaLabel` | `string`                     | `undefined` | Accessible label exposed to assistive technologies                       |
| `id`        | `string`                     | `undefined` | Explicit element identifier used for label association and DOM targeting |
| `testId`    | `string`                     | `undefined` | Stable `data-testid` selector for automated tests                        |
| `style`     | `PrimitiveStyle`             | `undefined` | Inline style overrides merged onto the root element                      |
| `ref`       | `Ref<unknown>`               | `undefined` | Forwarded reference to the underlying host element                       |

_Source: `packages/ui/src/components/avatar-group/types/avatar_group_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `AvatarGroupModel`, behavior in `AvatarGroupController`, and style resolution in `AvatarGroupStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.defaults.avatar`, `config.layout.direction`, `config.layout.zIndex`, `config.motion.reducedMotion`, `config.typography.fontFamily`, `config.typography.roles` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="dialog"`, `role="group"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
