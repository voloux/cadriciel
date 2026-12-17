# Core Module: `Mvc`

Defines the foundational `BaseModel`, `BaseController`, `BaseView`, `BaseStyleResolver`, and `useMvcController` abstractions. Exported from `@voloux/ui/core`.

## Usage

```ts
import { BaseController, BaseModel, BaseStyleResolver, BaseView } from "@voloux/ui/core";
```

## Public Exports

| Export                    | Category       |
| ------------------------- | -------------- |
| `BaseController`          | Controller     |
| `BaseModel`               | Model          |
| `BaseStyleResolver`       | Style resolver |
| `BaseView`                | View           |
| `CollectionController`    | Controller     |
| `CollectionModel`         | Model          |
| `FormFieldController`     | Controller     |
| `FormFieldModel`          | Model          |
| `MediaPlaybackController` | Controller     |
| `MediaPlaybackModel`      | Model          |
| `PresentationController`  | Controller     |
| `PresentationModel`       | Model          |
| `TemporalController`      | Controller     |
| `TemporalModel`           | Model          |
| `WebStyleNormalizer`      | Utility        |
| `useMvcController`        | Controller     |

_Source: `packages/ui/src/core/mvc/index.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `BaseModel`, `CollectionModel`, `FormFieldModel`, `MediaPlaybackModel`, `PresentationModel`, `TemporalModel`, behavior in `BaseController`, `CollectionController`, `FormFieldController`, `MediaPlaybackController`, `PresentationController`, `TemporalController`, `useMvcController`, style resolution in `BaseStyleResolver`, and output serialization in `BaseView` under unidirectional `MVC` layer rules.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
