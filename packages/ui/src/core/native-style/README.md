# Core Module: `Native Style`

Turns the web styles that components are written in into styles React Native lays out the same way: logical properties, CSS lengths and transforms, grids, gradients, scrolling boxes, and text styles that cascade. Exported from `@voloux/ui/core`.

## Usage

```ts
import { NativeFlowResolver, NativeStyleNormalizer } from "@voloux/ui/core";

const card = { display: "inline-flex", paddingInline: 12, width: "fit-content" };
const { viewStyle } = NativeStyleNormalizer.normalize(card);

// How the card places its content, for the styles of its items.
const flow = NativeFlowResolver.resolve(card);
const item = NativeStyleNormalizer.normalize({ flex: 1 }, "ltr", undefined, flow);
```

## Public Exports

| Export                      | Category       | Role                                                                                          |
| --------------------------- | -------------- | --------------------------------------------------------------------------------------------- |
| `NativeStyleNormalizer`     | Style resolver | Splits a web style into the style of a `View` and the text style its content inherits         |
| `NativeTextStyleResolver`   | Style resolver | Reads CSS text styles, and hands them down to content                                         |
| `NativeLengthResolver`      | Style resolver | Reads lengths that depend on the window, such as `50vh` and `calc(100dvh - 48px)`             |
| `NativeFlowResolver`        | Style resolver | Tells how a container places and sizes its content, on which `flex: 1` and percentages depend |
| `NativeScrollStyleResolver` | Style resolver | Splits a box that scrolls into a frame and the content of a `ScrollView`                      |
| `NativeGridController`      | Controller     | Lays out CSS grids with flex boxes                                                            |
| `NativeGridTemplateParser`  | Helper         | Reads `grid-template-columns` and `grid-column`                                               |
| `NativeGradientReader`      | Helper         | Picks the layers of a `background-image` that React Native can draw                           |
| `NativeTextWrapper`         | Helper         | Puts loose text into a `Text`, without which React Native crashes                             |
| `CssVariableResolver`       | Helper         | Replaces `var(--name, fallback)` with a known value                                           |
| `InheritedTextStyleContext` | Context        | The text style of the containers around an element                                            |
| `NativeFlowContext`         | Context        | The flow of the container around an element                                                   |
| `NativeViewportContext`     | Context        | The size of the window, provided by `VolouxProvider`                                          |
| `SCREEN_FLOW`               | Constant       | The flow of an app's own views: a column with the size of the screen                          |

_Source: `packages/ui/src/core/native-style/index.ts`._

## Where React Native Differs from a Browser

- **Heights in percent** are taken from the space that is available, even in a container that is only as tall as its content. The normalizer keeps them where the container has a height, and lets the item fill the container or ignores them elsewhere.
- **`flex: 1`** starts from nothing. It keeps doing so in rows with a known width. In columns, and in content that scrolls, items start from the size of their content. In a container that is as large as its content there is nothing to share out, so items keep their size.
- **A box with `overflow: auto`** does not scroll. It becomes a frame with a `ScrollView` inside. A box that may scroll both ways scrolls down; `ScrollViewPrimitive` takes `minContentWidth` for content that has to scroll both ways.
- **`min()` and `max()`** leave out percentages: `min(100%, 84vw)` is `84vw`.
- **Left and right** are swapped by React Native on devices with a language that is read from right to left. The normalizer names the sides by the direction of the layout, so `left` stays left, and `NativeFlowResolver.redirect` starts a part of the page with a direction of its own.
- **A `ScrollView`** grows to the end of the screen. Where its container is only as tall as its content, `NativeScrollStyleResolver.resolveGrowth` stops that.
- **Grids** become rows of cells. An item fills its cell, so cards next to each other are equally tall, unless it has a height or an `alignSelf` of its own.

## Responsibilities

- **One place for every difference:** `Box`, `TextPrimitive`, `PressablePrimitive`, `SurfaceFrame`, and `MotionView` all read styles through `NativeStyleNormalizer`, so a component looks the same whichever of them draws it.
- **No renderer needed:** Everything here is a pure function of the style, so it runs in Node tests without React Native.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
