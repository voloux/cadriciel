# `VolouxProvider`

`VolouxProvider` renders a surface runtime component for `@voloux/ui`. Exported from `@voloux/ui/surface`.

## Usage

```tsx
import { VolouxProvider } from "@voloux/ui/surface";

export function App() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <div>Application content</div>
    </VolouxProvider>
  );
}
```

## Props

| Name                  | Type                                  | Default                     | Description                                                  |
| --------------------- | ------------------------------------- | --------------------------- | ------------------------------------------------------------ |
| `config`              | `VolouxConfig \| PartialVolouxConfig` | `undefined`                 | Configures config behavior                                   |
| `scheme`              | `"system" \| "light" \| "dark"`       | `undefined`                 | Configures scheme behavior                                   |
| `reducedTransparency` | `boolean`                             | `systemReducedTransparency` | Configures reduced transparency behavior                     |
| `injectGlobalCss`     | `boolean`                             | `undefined`                 | Configures inject global css behavior                        |
| `styleNonce`          | `string`                              | `undefined`                 | Configures style nonce behavior                              |
| `electronAdapter`     | `ElectronAdapter`                     | `parentAdapter`             | Configures electron adapter behavior                         |
| `locale`              | `string`                              | `undefined`                 | BCP 47 locale tag overriding the active i18n provider locale |
| `messages`            | `Partial<VolouxMessages>`             | `undefined`                 | Message records rendered inside the conversation view        |
| `className`           | `string`                              | `undefined`                 | Optional CSS class name forwarded on web renderers           |
| `testID`              | `string`                              | `undefined`                 | Stable `data-testid` selector for automated tests            |
| `children`            | `ReactNode`                           | `undefined`                 | Nested content rendered inside the component                 |

_Source: `packages/ui/src/surface/components/voloux-provider/types/voloux_provider_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `VolouxProviderModel` and behavior in `VolouxProviderController` under unidirectional `MVC` layer rules.
- **Cross-platform delivery:** Ships dedicated platform implementations for Electron, React Native, React Web selected through package export conditions.
