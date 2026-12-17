# Core Module: `Formatting`

Provides locale-aware number parsing, Unicode grapheme segmentation, `IME` composition detection, and safe URL sanitization. Exported from `@voloux/ui/core`.

## Usage

```ts
import {
  AccessibilityMapper,
  CalendarGridBuilder,
  ChartScaleEngine,
  CurrencyFormatter,
} from "@voloux/ui/core";
```

## Public Exports

| Export                  | Category |
| ----------------------- | -------- |
| `AccessibilityMapper`   | Utility  |
| `CalendarGridBuilder`   | Utility  |
| `ChartScaleEngine`      | Utility  |
| `CurrencyFormatter`     | Utility  |
| `DurationFormatter`     | Utility  |
| `FuzzyMatcher`          | Utility  |
| `LineDiffEngine`        | Utility  |
| `LocaleNumberParser`    | Utility  |
| `PhoneFormatter`        | Utility  |
| `QrMatrixEncoder`       | Utility  |
| `ScheduleOverlapSolver` | Utility  |
| `StrokeSmoother`        | Utility  |
| `UnicodeTextHelper`     | Utility  |
| `UrlSanitizer`          | Utility  |

_Source: `packages/ui/src/core/formatting/index.ts`._

## Responsibilities

- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
