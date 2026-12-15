# Voloux UI Usage and Patterns

Import components across all 12 domains, render the 2,078 Bootstrap Icons, configure global interaction physics, compile design tokens with the `voloux-ui` CLI, and integrate React Native renderers.

## Complete 12-Domain Component Directory

`@voloux/ui` exports 126 components in total: 125 domain components grouped across 12 domain subpaths plus the standalone `Icon` component exported from `@voloux/ui` and `@voloux/ui/primitives`. Every component below is also re-exported from the root `@voloux/ui` barrel.

| Domain Subpath                           | Count | Exported Components                                                                                                                                                                                                                       |
| ---------------------------------------- | ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@voloux/ui/layout`                      | 10    | `AspectRatio`, `Container`, `Divider`, `Grid`, `Masonry`, `ScrollArea`, `SplitPane`, `Stack`, `StickyHeader`, `Surface`                                                                                                                   |
| `@voloux/ui/typography`                  | 7     | `Blockquote`, `CodeBlock`, `Heading`, `Highlight`, `InlineCode`, `Kbd`, `Text`                                                                                                                                                            |
| `@voloux/ui/actions`                     | 10    | `ActionBar`, `Button`, `ButtonGroup`, `CopyButton`, `FloatingActionButton`, `HoldToConfirmButton`, `IconButton`, `Link`, `SplitButton`, `ToggleButton`                                                                                    |
| `@voloux/ui/forms`                       | 14    | `CurrencyInput`, `FormField`, `MarkdownInput`, `NumberInput`, `OtpInput`, `PasswordInput`, `PhoneInput`, `PinPad`, `RichTextEditor`, `SearchInput`, `SignaturePad`, `TagInput`, `TextArea`, `TextField` (also exports `FormFieldContext`) |
| `@voloux/ui/selection`                   | 14    | `Checkbox`, `CheckboxGroup`, `ColorPicker`, `Combobox`, `FileUpload`, `MultiSelect`, `RadioGroup`, `RangeSlider`, `Rating`, `ReactionPicker`, `SegmentedControl`, `Select`, `Slider`, `Switch`                                            |
| `@voloux/ui/temporal`                    | 6     | `Calendar`, `DatePicker`, `DateRangePicker`, `DurationPicker`, `ScheduleView`, `TimePicker`                                                                                                                                               |
| `@voloux/ui/navigation`                  | 12    | `BackToTop`, `BottomTabBar`, `Breadcrumbs`, `CommandPalette`, `NavigationRail`, `Pagination`, `Sidebar`, `SkipLink`, `Stepper`, `TableOfContents`, `Tabs`, `TopAppBar`                                                                    |
| `@voloux/ui/overlays`                    | 11    | `ActionSheet`, `AlertDialog`, `BottomSheet`, `ContextMenu`, `Drawer`, `DropdownMenu`, `HoverCard`, `Lightbox`, `Modal`, `Popover`, `Tooltip`                                                                                              |
| `@voloux/ui/feedback`                    | 11    | `Alert`, `Badge`, `Banner`, `Chip`, `Coachmark`, `EmptyState`, `ProgressBar`, `ProgressRing`, `Skeleton`, `Spinner`, `Toast`                                                                                                              |
| `@voloux/ui/collections`                 | 14    | `Accordion`, `Card`, `Carousel`, `Collapsible`, `DataTable`, `FilterBar`, `KanbanBoard`, `KeyValueList`, `List`, `SortableList`, `StatCard`, `SwipeableRow`, `Timeline`, `TreeView`                                                       |
| `@voloux/ui/media`                       | 9     | `AudioPlayer`, `Avatar`, `AvatarGroup`, `ChartSuite`, `Image`, `ImageCropper`, `MapSurface`, `QrCode`, `VideoPlayer`                                                                                                                      |
| `@voloux/ui/surfaces`                    | 7     | `ChatComposer`, `ChatThread`, `CommentThread`, `DiffViewer`, `NotificationCenter`, `PricingTable`, `StreamingMessage`                                                                                                                     |
| `@voloux/ui` and `@voloux/ui/primitives` | 1     | `Icon`                                                                                                                                                                                                                                    |

_Source: `packages/ui/src/index.ts` and `packages/ui/src/domains/*.ts`._

## Icons and Embedded Bootstrap Icons

`@voloux/ui` embeds 2,078 Bootstrap Icons as compact vector path data with zero external icon font requests. Import `Icon`, `bootstrapIconNames`, `isBootstrapIconName`, and the `BootstrapIconName` type from `@voloux/ui` or `@voloux/ui/primitives`.

### Render and Validate Icons

Use `Icon` directly for standalone icons, and validate dynamic strings from APIs or CMS payloads with `isBootstrapIconName`.

```tsx
import { Icon, bootstrapIconNames, isBootstrapIconName } from "@voloux/ui";

import type { BootstrapIconName } from "@voloux/ui";

export function StatusGlyph({ rawName }: { readonly rawName: string }) {
  const safeName: BootstrapIconName = isBootstrapIconName(rawName) ? rawName : "question-circle";

  return (
    <Icon
      name={safeName}
      size="md"
      tone="brand"
      rotate={0}
      flip="horizontal"
      mirrorInRtl
      ariaLabel={`Status icon (${bootstrapIconNames.length} icons available)`}
    />
  );
}
```

### `Icon` Props Reference

| Prop          | Type                                             | Behavior                                                                                                                            |
| ------------- | ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| `name`        | `BootstrapIconName`                              | Required icon identifier from the 2,078 embedded Bootstrap Icons                                                                    |
| `size`        | `"xs" \| "sm" \| "md" \| "lg" \| "xl" \| number` | Maps named presets to `12`, `14`, `16`, `20`, or `24` pixels, or accepts a numeric pixel size                                       |
| `tone`        | `SemanticTone`                                   | Resolves color from the active theme token ramp (`neutral`, `brand`, `secondary`, `accent`, `success`, `warning`, `danger`, `info`) |
| `color`       | `string`                                         | Explicit color override; takes precedence over `tone` and inherited text color                                                      |
| `rotate`      | `0 \| 90 \| 180 \| 270 \| number`                | Applies a clockwise rotation transform in degrees                                                                                   |
| `flip`        | `"horizontal" \| "vertical" \| "both"`           | Mirrors the glyph along the horizontal, vertical, or both axes                                                                      |
| `mirrorInRtl` | `boolean`                                        | Flips the glyph horizontally when `config.layout.direction` is `"rtl"`                                                              |
| `spin`        | `boolean`                                        | Enables continuous rotation for loading indicators on web                                                                           |
| `ariaLabel`   | `string`                                         | Marks the icon as semantic (`role="img"`); omit for decorative icons (`aria-hidden`)                                                |

_Source: `packages/ui/src/primitives/types/icon-props.ts` and `packages/ui/src/primitives/types/icon-size.ts`._

### Custom Icon Adapters, Defaults, and String Icon Slots

Override icon rendering or defaults for an entire subtree using `IconAdapterContext` and `IconDefaultsContext` from `@voloux/ui` or `@voloux/ui/primitives`:

- **`IconDefaultsContext`:** Supply default `defaultSize`, `color`, `strokeWidth`, `lineCap`, or `opticalWeightMatch` values without wrapping every `Icon` instance.
- **`IconAdapterContext`:** Provide a `{ renderIcon }` adapter to delegate icon rendering to a custom SVG set, native symbol library, or `react-native-svg` renderer.
- **String icon slots via `renderIconSlot`:** Component props that accept an icon slot (such as `Button`, `Alert`, or `Banner`) pass through the internal `renderIconSlot` helper. Passing a `BootstrapIconName` string (such as `"check-circle"`), a structural icon alias, or a custom React node renders consistently without boilerplate JSX.

## Configurable Advanced Interactions

Global interaction physics live under the `interaction` axis in `voloux.config.json`. Components and hooks read these settings from `useVolouxConfig()`, so a single config change governs gestures, drag-and-drop, resizing, scrubbing, haptics, and tactile audio across the application.

### Global `interaction` Configuration Sub-Axes

| Config Path               | Key Properties                                                                                                                              | Governing Scope                                                          |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `interaction.gestures`    | `enabled`, `swipeThresholdPx`, `swipeVelocityPxPerSec`, `longPressDelayMs`, `doubleTapWindowMs`, `pinchZoom`, `rubberBand`, `pullToRefresh` | Swipeable rows, sheets, lightboxes, scroll containers, and gesture hooks |
| `interaction.dragAndDrop` | `enabled`, `activationDistancePx`, `touchLongPressToDrag`, `dropPreviewStyle` (`"line" \| "ghost" \| "slot"`), `autoScrollEdgePx`           | `SortableList`, `KanbanBoard`, and draggable item workflows              |
| `interaction.resizing`    | `enabled`, `handleHitWidthPx`, `snapToGridPx`, `doubleClickReset`, `showDimensionHud`                                                       | `SplitPane`, resizable panels, and `useResizeHandle`                     |
| `interaction.scrubbing`   | `enabled`, `sensitivity`, `fineMultiplier`, `coarseMultiplier`, `holdRepeatDelayMs`, `holdRepeatIntervalMs`                                 | `NumberInput`, `CurrencyInput`, `DurationPicker`, and `useScrubDrag`     |
| `interaction.haptics`     | `enabled`, `intensity` (`"subtle" \| "standard" \| "crisp"`)                                                                                | Web Vibration API and native haptic feedback via `useTactileFeedback`    |
| `interaction.audio`       | `enabled`, `profile` (`"none" \| "subtle" \| "tactile"`)                                                                                    | Synthesized Web Audio cues synchronized with tactile events              |

_Source: `packages/ui/src/config/types/interaction-axis-config.ts`._

### Exported Interaction Hooks

Import all eight interaction hooks directly from `@voloux/ui`. Each hook honors its corresponding `interaction.*` configuration flags and automatically triggers `useTactileFeedback` on threshold crossings, snaps, and boundaries.

| Hook                 | Purpose                                                                                                           | Primary Return Values                                          |
| -------------------- | ----------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| `useSwipeGesture`    | Tracks directional pointer swipes with axis locking, velocity commit, and rubber-band damping                     | `offsetPx`, `isSwiping`, `direction`, `handlers`               |
| `useResizeHandle`    | Drives pointer and keyboard resizing with grid snapping, double-click reset, and dimension HUD labels             | `isResizing`, `showHud`, `hudLabel`, `hitWidthPx`, `handlers`  |
| `useScrubDrag`       | Supports drag-to-scrub numeric adjustments with `Shift` coarse and `Alt` fine multipliers plus hold-repeat timers | `isScrubbing`, `handlers`, `startHoldRepeat`, `stopHoldRepeat` |
| `usePinchPanZoom`    | Handles two-finger pinch scaling, wheel zoom, inertial panning, and double-tap zoom gestures                      | Zoom and pan state plus pointer and wheel `handlers`           |
| `usePullToRefresh`   | Manages top-of-scroll pull gestures with rubber-band resistance and refresh commit thresholds                     | `pullDistance`, `progress`, `isPulling`, `isReady`, `handlers` |
| `useLongPress`       | Fires timed press callbacks with movement cancellation and optional touch-only filtering                          | `isPressing`, `handlers`                                       |
| `useDoubleTap`       | Detects single-tap versus double-tap gestures and resolves `"left"`, `"center"`, or `"right"` tap zones           | `handleTap`                                                    |
| `useTactileFeedback` | Coordinates configured `interaction.haptics` and `interaction.audio` feedback for semantic events                 | `trigger`, `cancel`                                            |

_Source: `packages/ui/src/index.ts` and `packages/ui/src/hooks/*.ts`._

## Token Compilation, Contrast Auditing, and the `voloux-ui` CLI

Use the bundled `voloux-ui` binary to scaffold configs, validate schemas, compile static token artifacts, and enforce contrast compliance in CI.

### CLI Commands

1. **Initialize a starter configuration:** Generate `voloux.config.json` with a chosen preset (defaults to `"liquid-glass"`).

   ```bash
   npx voloux-ui init --preset liquid-glass --out voloux.config.json
   ```

2. **Validate a configuration file:** Check required keys, color syntax, and numeric ranges before committing or building.

   ```bash
   npx voloux-ui validate voloux.config.json
   ```

3. **Compile design tokens:** Emit `voloux.css`, `voloux.tokens.native.ts`, `voloux.schema.json`, and an optional `voloux.tailwind.css` file into `--out-dir` (defaults to `voloux-generated`).

   ```bash
   npx voloux-ui compile voloux.config.json --tailwind --out-dir ./src/generated/voloux
   ```

4. **Audit color contrast:** Evaluate WCAG 2.x ratios and APCA (Accessible Perceptual Contrast Algorithm) lightness contrast across light and dark ramps. Exits with code `1` if any foreground-background pair fails.

   ```bash
   npx voloux-ui audit-contrast voloux.config.json
   ```

### Programmatic Token API

Import token compilation and audit utilities from `@voloux/ui` or `@voloux/ui/tokens` to integrate token generation into custom build pipelines:

```ts
import { resolveConfig } from "@voloux/ui/config";
import {
  auditTokenContrast,
  compileTokens,
  emitNativeTokenModule,
  emitTailwindThemeCss,
  emitWebCss,
} from "@voloux/ui/tokens";

import rawConfig from "./voloux.config.json";

const resolved = resolveConfig(rawConfig);
const tokens = compileTokens(resolved);
const contrastReport = auditTokenContrast(tokens);
const css = emitWebCss(tokens);
const tailwindCss = emitTailwindThemeCss(tokens);
const nativeModule = emitNativeTokenModule(tokens);
```

## React Native Integration

`@voloux/ui` ships dedicated native entrypoints for `@voloux/ui/motion`, `@voloux/ui/surface`, and `@voloux/ui/primitives`.

1. **Install native peer dependencies:** Add `react >=19.0.0` and `react-native >=0.76.0` to your project. Bundlers that support package `exports` conditions resolve `"react-native"` automatically without custom aliases.
2. **Provide a vector or icon renderer adapter:** React Native does not include a built-in SVG element. Wrap your root tree inside `VectorRendererAdapterContext` (for `Icon`, `QrCode`, `ChartSuite`, and `VectorCanvas`) or `IconAdapterContext` (for icon-only delegation) using `react-native-svg` or your preferred native vector library.

```tsx
import Svg, { Path } from "react-native-svg";

import { VectorRendererAdapterContext, VolouxProvider } from "@voloux/ui";

import config from "./voloux.config.json";

import type { VectorRendererAdapter } from "@voloux/ui/primitives";

const vectorAdapter: VectorRendererAdapter = {
  renderVector: ({ width, height, viewBox, paths }) => (
    <Svg width={width} height={height} viewBox={viewBox}>
      {paths.map((cmd, index) => (
        <Path key={index} d={cmd.d} fill={cmd.fill} fillRule={cmd.fillRule} opacity={cmd.opacity} />
      ))}
    </Svg>
  ),
};

export function AppRoot({ children }: { readonly children: React.ReactNode }) {
  return (
    <VolouxProvider config={config}>
      <VectorRendererAdapterContext value={vectorAdapter}>{children}</VectorRendererAdapterContext>
    </VolouxProvider>
  );
}
```

## Verification

Run validation and contrast checks after modifying `voloux.config.json` or updating palette colors:

```bash
npx voloux-ui validate voloux.config.json && npx voloux-ui audit-contrast voloux.config.json
```

Both commands exit with status `0` when the schema and every audited light and dark token pair pass.

## Agent Troubleshooting and Guardrails

Consult this table to diagnose common integration failures quickly.

| Symptom or Error                                                    | Root Cause                                                                                                                                                            | Resolution                                                                                                                                               |
| ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Unknown configuration property "<key>"`                            | `validateConfig` rejects any root key outside the 15 allowed `VolouxConfig` properties                                                                                | Remove extra root keys or move custom metadata outside `voloux.config.json`                                                                              |
| Unexpected spacing or type error on layout `gap` or `padding` props | Raw numeric pixel values passed where semantic spacing tokens (`"xs"`, `"sm"`, `"md"`, `"lg"`, `"xl"`) are expected, or `geometry.spacingUnit` out of `[2, 16]` range | Pass spacing scale tokens on layout components and keep `geometry.spacingUnit` within `2`–`16`                                                           |
| `ReferenceError: window is not defined` during SSR                  | Application code accesses browser globals directly instead of reading `@voloux/ui/surface` hooks                                                                      | Use `useBreakpoint`, `useColorScheme`, and `VolouxProvider` with `injectGlobalCss` (SSR-safe without accessing `window` during initial render)           |
| `FAIL light <pair>: WCAG=..., APCA=...` from `audit-contrast`       | Brand, neutral, or semantic override color fails the configured contrast target                                                                                       | Adjust `palette.brand`, `palette.neutral`, or `color.semantic.*`, or tune `color.contrast` in `voloux.config.json` and re-run `voloux-ui audit-contrast` |
| `useVolouxContext must be used inside a <VolouxProvider>.`          | A component or hook (`useVolouxConfig`, `useVolouxTokens`, `useColorScheme`) rendered outside `VolouxProvider`                                                        | Wrap the root application or test harness in `<VolouxProvider config={config}>`                                                                          |
| Icons render as empty boxes on React Native                         | Neither `VectorRendererAdapterContext` nor `IconAdapterContext` is provided                                                                                           | Provide a `VectorRendererAdapter` backed by `react-native-svg` at the app root                                                                           |

_Source: `packages/ui/src/config/utils/validate-config.ts`, `packages/ui/src/surface/hooks/use-voloux-context.ts`, and `packages/ui/src/primitives/components/icon.native.tsx`._
