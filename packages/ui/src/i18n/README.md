# `@voloux/ui` Internationalization (`i18n`) Subsystem

Provides `VolouxI18nProvider`, `useVolouxMessages`, `formatMessage`, and ten complete tree-shakeable locale message bundles (`en`, `es`, `fr`, `de`, `ja`, `zh`, `ar`, `he`, `pt`, and `ko`). Entrypoint: `@voloux/ui/i18n`.

## Usage

```ts
import { VolouxI18nContext, VolouxI18nProvider, enMessages, formatMessage } from "@voloux/ui/i18n";
```

## Exports and Scope

| Item                 | Role                |
| -------------------- | ------------------- |
| `VolouxI18nContext`  | React context       |
| `VolouxI18nProvider` | Component or class  |
| `enMessages`         | Constant or utility |
| `formatMessage`      | Constant or utility |
| `useVolouxMessages`  | React hook          |

_Source: `packages/ui/src/i18n/index.ts`._

## Responsibilities

- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
