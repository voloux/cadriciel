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

```ts
LocaleNumberParser.parseNumber("1.234,5", "de-DE"); // 1234.5
LocaleNumberParser.parseNumber("١٬٢٣٤", "ar-EG"); // 1234
LocaleNumberParser.formatNumber(1234.5, "de-DE"); // "1.234,5"
CurrencyFormatter.resolveMinorUnitExponent("JPY"); // 0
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

- **Numbers of every language:** `LocaleNumberParser` reads digits of every script and the signs of a language. A single `.` or `,` is the decimal sign, unless the language groups thousands with it and exactly three digits follow.
- **Every engine:** Uses only parts of `Intl` that React Native has on iOS and Android too.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
