# Core Module: `RichText`

Provides structured rich-text document models, block formatting commands, and deterministic Markdown parsing and serialization. Exported from `@voloux/ui/core`.

## Usage

```ts
import {
  RichTextBlockFactory,
  RichTextClipboardParser,
  RichTextClipboardSerializer,
  RichTextEditEngine,
} from "@voloux/ui/core";
```

## Public Exports

| Export                         | Category   |
| ------------------------------ | ---------- |
| `RichTextBlockFactory`         | Utility    |
| `RichTextClipboardParser`      | Utility    |
| `RichTextClipboardSerializer`  | Utility    |
| `RichTextEditEngine`           | Utility    |
| `RichTextEngineController`     | Controller |
| `RichTextEngineModel`          | Model      |
| `RichTextFormatEngine`         | Utility    |
| `RichTextHistoryStack`         | Utility    |
| `RichTextInlineEngine`         | Utility    |
| `RichTextInputRuleEngine`      | Utility    |
| `RichTextLinkSanitizer`        | Utility    |
| `RichTextListNumbering`        | Utility    |
| `RichTextMarkdownInlineParser` | Utility    |
| `RichTextMarkdownParser`       | Utility    |
| `RichTextMarkdownSerializer`   | Utility    |
| `RichTextPositionEngine`       | Utility    |
| `RichTextSourceEditor`         | Utility    |
| `RichTextSourceHighlighter`    | Utility    |
| `RichTextTextBoundary`         | Utility    |

_Source: `packages/ui/src/core/rich-text/index.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `RichTextEngineModel` and behavior in `RichTextEngineController` under unidirectional `MVC` layer rules.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
