# Core Module: `Otp`

Implements headless one-time passcode digit buffering, paste distribution, and focus slot navigation. Exported from `@voloux/ui/core`.

## Usage

```ts
import { OtpController, OtpModel } from "@voloux/ui/core";
```

## Public Exports

| Export          | Category   |
| --------------- | ---------- |
| `OtpController` | Controller |
| `OtpModel`      | Model      |

_Source: `packages/ui/src/core/otp/index.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `OtpModel` and behavior in `OtpController` under unidirectional `MVC` layer rules.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
