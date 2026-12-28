[Voloux Documentation Hub](../README.md) / [UI Library](./README.md) / Usage and Patterns

# Voloux UI Usage and Patterns

Import components across all 12 domains, render the 2,078 Bootstrap Icons, configure global interaction physics, compile design tokens with the `voloux-ui` CLI, and integrate React Native and Electron desktop renderers.

## Complete 12-Domain Component Directory

`@voloux/ui` exports 126 components across 12 domain subpaths, with `Icon` exported from `@voloux/ui/media`, `@voloux/ui/primitives`, and the root `@voloux/ui` barrel. Every component below is also re-exported from `@voloux/ui`.

| Domain Subpath           | Count | Exported Components                                                                                                                                                                                                                       |
| ------------------------ | ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@voloux/ui/layout`      | 10    | `AspectRatio`, `Container`, `Divider`, `Grid`, `Masonry`, `ScrollArea`, `SplitPane`, `Stack`, `StickyHeader`, `Surface`                                                                                                                   |
| `@voloux/ui/typography`  | 7     | `Blockquote`, `CodeBlock`, `Heading`, `Highlight`, `InlineCode`, `Kbd`, `Text`                                                                                                                                                            |
| `@voloux/ui/actions`     | 10    | `ActionBar`, `Button`, `ButtonGroup`, `CopyButton`, `FloatingActionButton`, `HoldToConfirmButton`, `IconButton`, `Link`, `SplitButton`, `ToggleButton`                                                                                    |
| `@voloux/ui/forms`       | 14    | `CurrencyInput`, `FormField`, `MarkdownInput`, `NumberInput`, `OtpInput`, `PasswordInput`, `PhoneInput`, `PinPad`, `RichTextEditor`, `SearchInput`, `SignaturePad`, `TagInput`, `TextArea`, `TextField` (also exports `FormFieldContext`) |
| `@voloux/ui/selection`   | 14    | `Checkbox`, `CheckboxGroup`, `ColorPicker`, `Combobox`, `FileUpload`, `MultiSelect`, `RadioGroup`, `RangeSlider`, `Rating`, `ReactionPicker`, `SegmentedControl`, `Select`, `Slider`, `Switch`                                            |
| `@voloux/ui/temporal`    | 6     | `Calendar`, `DatePicker`, `DateRangePicker`, `DurationPicker`, `ScheduleView`, `TimePicker`                                                                                                                                               |
| `@voloux/ui/navigation`  | 12    | `BackToTop`, `BottomTabBar`, `Breadcrumbs`, `CommandPalette`, `NavigationRail`, `Pagination`, `Sidebar`, `SkipLink`, `Stepper`, `TableOfContents`, `Tabs`, `TopAppBar`                                                                    |
| `@voloux/ui/overlays`    | 11    | `ActionSheet`, `AlertDialog`, `BottomSheet`, `ContextMenu`, `Drawer`, `DropdownMenu`, `HoverCard`, `Lightbox`, `Modal`, `Popover`, `Tooltip`                                                                                              |
| `@voloux/ui/feedback`    | 11    | `Alert`, `Badge`, `Banner`, `Chip`, `Coachmark`, `EmptyState`, `ProgressBar`, `ProgressRing`, `Skeleton`, `Spinner`, `Toast`                                                                                                              |
| `@voloux/ui/collections` | 14    | `Accordion`, `Card`, `Carousel`, `Collapsible`, `DataTable`, `FilterBar`, `KanbanBoard`, `KeyValueList`, `List`, `SortableList`, `StatCard`, `SwipeableRow`, `Timeline`, `TreeView`                                                       |
| `@voloux/ui/media`       | 10    | `AudioPlayer`, `Avatar`, `AvatarGroup`, `ChartSuite`, `Icon`, `Image`, `ImageCropper`, `MapSurface`, `QrCode`, `VideoPlayer`                                                                                                              |
| `@voloux/ui/surfaces`    | 7     | `ChatComposer`, `ChatThread`, `CommentThread`, `DiffViewer`, `NotificationCenter`, `PricingTable`, `StreamingMessage`                                                                                                                     |

_Source: `packages/ui/src/index.ts` and `packages/ui/src/domains/*.ts`._

## Icons and Embedded Bootstrap Icons

`@voloux/ui` embeds 2,078 Bootstrap Icons as compact vector path data with zero external icon font requests. Import `Icon` from `@voloux/ui`, `@voloux/ui/media`, or `@voloux/ui/primitives`, and import `bootstrapIconNames`, `IconRegistryController`, and the `BootstrapIconName` type from `@voloux/ui` or `@voloux/ui/primitives` (`@voloux/ui/media` also exports `IconProps`, `IconSize`, and `BootstrapIconName`).

### Render and Validate Icons

Use `Icon` directly for standalone icons, and validate dynamic strings from APIs or CMS payloads with `IconRegistryController.isBootstrapIconName`.

```tsx
import { Icon, IconRegistryController, bootstrapIconNames } from "@voloux/ui";

import type { BootstrapIconName } from "@voloux/ui";

export function StatusGlyph({ rawName }: { readonly rawName: string }) {
  const safeName: BootstrapIconName = IconRegistryController.isBootstrapIconName(rawName)
    ? rawName
    : "question-circle";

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
| `size`        | `"xs" \| "sm" \| "md" \| "lg" \| "xl" \| number` | Named sizes are `12`, `14`, `16`, `20`, and `24` pixels beside body text of 16px and follow its size; numbers are exact pixels      |
| `tone`        | `SemanticTone`                                   | Resolves color from the active theme token ramp (`neutral`, `brand`, `secondary`, `accent`, `success`, `warning`, `danger`, `info`) |
| `color`       | `string`                                         | Explicit color override; takes precedence over `tone` and inherited text color                                                      |
| `rotate`      | `0 \| 90 \| 180 \| 270 \| number`                | Applies a clockwise rotation transform in degrees                                                                                   |
| `flip`        | `"horizontal" \| "vertical" \| "both"`           | Mirrors the glyph along the horizontal, vertical, or both axes                                                                      |
| `mirrorInRtl` | `boolean`                                        | Flips the glyph horizontally when `config.layout.direction` is `"rtl"`                                                              |
| `spin`        | `boolean`                                        | Enables continuous rotation for loading indicators                                                                                  |
| `ariaLabel`   | `string`                                         | Marks the icon as semantic (`role="img"`); omit for decorative icons (`aria-hidden`)                                                |

_Source: `packages/ui/src/primitives/components/icon/types/icon_props.ts` and `packages/ui/src/primitives/components/icon/types/icon_size.ts`._

### Custom Icon Adapters, Defaults, and String Icon Slots

Override icon rendering or defaults for an entire subtree using `IconAdapterContext` and `IconDefaultsContext` from `@voloux/ui` or `@voloux/ui/primitives`:

- **`IconDefaultsContext`:** Supply default `defaultSize`, `color`, `strokeWidth`, `lineCap`, or `opticalWeightMatch` values without wrapping every `Icon` instance.
- **`IconAdapterContext`:** Provide a `{ renderIcon }` adapter to delegate icon rendering to a custom SVG set, native symbol library, or `react-native-svg` renderer. The adapter receives `name`, `size`, `color`, `ariaLabel`, `testId`, and the `strokeWidth` and `lineCap` of the brand, so an outline set can follow the `icons` axis. `Icon` applies `rotate`, `flip`, `spin`, `mirrorInRtl`, and `style` around the result, so an adapter only draws the icon.
- **String icon slots via `IconSlot`:** Every component prop that accepts an icon (such as `leadingIcon` of `Button`, `icon` of `Alert`, or the items of menus and navigation) renders through the shared `IconSlot` component. Passing a `BootstrapIconName` string (such as `"check-circle"`), a structural icon alias, or a custom React node renders consistently without boilerplate JSX.

## Placing and Sizing Components

Every component takes a `style`. Keys that size or place it (`width`, `flex`, `alignSelf`, `margin`, `position`, `order`, and so on) act on its outermost element. All other keys act on the box that is painted. This also holds for components that consist of several boxes, such as a `Button` or a `Card` with `onPress`, so each one behaves in a flex or grid layout like a plain element:

```tsx
<Stack direction="horizontal" gap="2">
  <Button emphasis="outline" style={{ flex: 1 }}>
    Cancel
  </Button>
  <Button style={{ flex: 1 }}>Save</Button>
</Stack>
```

The keys of a `style` count in their order, as in CSS: `padding` replaces every side that the component gives itself, `paddingTop` only that one.

Text fields, cards, surfaces, and the navigation bars also adapt to a `backgroundColor`: their texts and icons switch to colors that are readable on it, as they do on a color of the configuration. A `boxShadow` replaces the shadow of a control, but never its focus ring:

```tsx
<Sidebar sections={sections} style={{ backgroundColor: "#0B1F4B" }} />
```

An `Image`, `Skeleton`, `QrCode`, `MapSurface`, or `SignaturePad` with a width in pixels keeps it next to long text, but never gets wider than its container. A share of the container, such as `width="50%"`, gives way like any other content.

## Global Control Shapes and Component Defaults

Configure brand-wide control shapes, borderless inputs, switch geometry, button typography, card surface presentation, and tab indicators once under `defaults` in `voloux.config.json` instead of repeating variant props at every call site. Per-instance component props still override these defaults when a single screen needs an exception.

```json
{
  "defaults": {
    "button": {
      "emphasis": "solid",
      "shape": "pill",
      "fontWeight": "bold",
      "textTransform": "none"
    },
    "input": { "emphasis": "soft", "shape": "pill", "borderless": true },
    "card": { "emphasis": "outline", "tier": "raised", "radius": "lg" },
    "badge": { "emphasis": "soft", "shape": "pill", "textTransform": "none" },
    "tabs": { "variant": "segmented" },
    "avatar": { "shape": "rounded" },
    "switch": { "shape": "rounded" }
  }
}
```

Both `Card` and `StatCard` inherit `defaults.card.emphasis`, `defaults.card.tier`, and `defaults.card.radius`, and `Badge` inherits `defaults.badge.emphasis`, `defaults.badge.shape`, and `defaults.badge.textTransform` (falling back to `typographyScale.uiTransform` when set to `"none"`). Setting `defaults.input.borderless` to `true` (default `false`) removes resting borders (`borderWidth: 0`) across text-entry controls (`TextField`, `SearchInput`, `Select`, `Combobox`, `PasswordInput`, `NumberInput`, and `TextArea`) while preserving focus and invalid-state borders. Setting `defaults.switch.shape` (`"pill" | "rounded" | "sharp"`, default `"pill"`) controls `Switch` track and thumb corner geometry: `"pill"` uses full pill and circle radii, `"rounded"` uses `radii.sm` and `Math.max(2, radii.xs)`, and `"sharp"` uses `0`. Use nested `<VolouxProvider config={{ defaults: { ... } }}>` overrides whenever a specific subtree—such as a dense admin drawer or marketing hero—requires a different control shape or card tier than the root application.

### Brand Ink Preservation, Muted Foreground Ink, and Radius Scaling

Fine-tune brand color fidelity, secondary ink contrast, and global corner rounding without replacing your active style preset:

```json
{
  "color": {
    "foregroundMuted": { "light": "#52525B", "dark": "#A1A1AA" },
    "preserveBrandSeed": true
  },
  "geometryScale": { "radiusMultiplier": 1.25 }
}
```

- **`color.foregroundMuted` (`{ light?: ColorInput; dark?: ColorInput }`):** Supply optional light and dark muted secondary foreground ink tokens. Voloux keeps the exact configured color while it is readable on the canvas, surface, and recessed fills, and otherwise shifts its lightness only as far as the active contrast mode requires.
- **`color.preserveBrandSeed` (`boolean`, default `false`):** Preserve the exact brand hex on `step9` across solid resting and solid selected states, including checked `Switch`, checked `Checkbox`, and active `ToggleButton`. The exact hex also applies to `step11` (active `Tabs`, brand text, and links) whenever it passes text contrast against the surface (`step1`). The active `color.contrast` setting determines compliance, and most presets default to a strict mode; if `voloux-ui audit-contrast` prints a `NOTE` showing a shifted brand color, set `color.contrast` to `"standard"` to preserve it verbatim. Dark brands such as `#000000` or `#122645` are lifted in dark mode so buttons stay visible; set `color.brand.dark` to choose that color yourself.
- **`geometryScale.radiusMultiplier` (`number`, range `0`–`3`, optional):** Override the active style preset's default corner-radius multiplier (`preset.radiusMultiplier`) directly in configuration. Omit this field to inherit the active style preset's multiplier.

## Triggers of Popovers, Menus, and Collapsible Sections

`Popover`, `DropdownMenu`, `HoverCard`, and `Collapsible` take any content as their `trigger`:

- **Controls:** A `Button`, a `Link`, or a `<button>` opens the panel itself and tells assistive technology whether it is open. A component of your own passes `onPress` on to its control, or `onClick` to a `<button>`.
- **Other content:** Text, an `Avatar`, or a row of your own gets a button around it, so that it can be pressed and reached by keyboard. In a `Collapsible` it becomes a header with a chevron.
- **Tooltips:** A `Tooltip` can stand around the trigger or around the whole component. A wrapper of your own that only adds something to its child stays around the trigger as well with `MyWrapper.wrapsTrigger = true`.
- **React Native:** A control that you build from React Native's own `Pressable` calls `useControlRegistration` from `@voloux/ui/core`. Its [README](../../packages/ui/src/core/control-scope/README.md) has an example.

```tsx
import { DropdownMenu, IconButton, Tooltip } from "@voloux/ui";

export function SettingsMenu() {
  return (
    <DropdownMenu
      items={[{ id: "profile", label: "Profile" }]}
      trigger={
        <Tooltip content="Settings">
          <IconButton ariaLabel="Settings" icon="gear" />
        </Tooltip>
      }
    />
  );
}
```

## Controls Inside of Labels, Rows, and Dialogs

A press, a key, or a drag belongs to the innermost control that it is meant for:

- **Labels and titles:** A link in the `label` or `description` of a `Checkbox`, `Switch`, or radio option is followed without changing the choice. So are links in the title of an `Accordion` section, in a `ToggleButton`, and in an interactive `Surface`.
- **Open panels:** A menu, popover, or calendar that opens inside of a list row, table, carousel, swipeable row, or dialog keeps its presses, keys, and drags to itself.
- **Hints:** A `Tooltip` goes away when its element is pressed, and never covers a panel that the element opens. It shows again when its text changes, for example from "Copy" to "Copied".

A pressable element of your own asks `NestedEventGuard` whether an event is its own. `React` passes on the events of a menu even if it is drawn at the end of the page:

```tsx
import { Button, DropdownMenu } from "@voloux/ui";
import { NestedEventGuard } from "@voloux/ui/core";

export function FileRow(props: { readonly onOpen: () => void }) {
  return (
    <div
      onClick={(event) => {
        if (!NestedEventGuard.isFromControl(event)) {
          props.onOpen();
        }
      }}
    >
      Report.pdf
      <DropdownMenu items={[{ id: "share", label: "Share" }]} trigger={<Button>More</Button>} />
    </div>
  );
}
```

## Text Fields on iPhones and iPads

Safari on an iPhone zooms into a field with less than `16px` of text as soon as it gets the focus, and does not zoom back. On iPhones and iPads, all fields therefore show what people type in `16px` at least. `RichTextEditor` keeps its sizes, because Safari only looks at the editor as a whole.

To keep smaller text in the fields, switch off the zoom of Safari in the viewport of your page, and the minimum in your stylesheet:

```html
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
```

```css
[data-vx-preset] {
  --vx-field-text-min: 0px;
}
```

In Safari, people can still zoom with two fingers then. On Android they cannot, so add `maximum-scale=1` only on iPhones.

## Keyboards of Phones

The keyboard of a phone starts a sentence with a capital and replaces words that it does not know. A user name or an order number has to stay as it is typed, so tell the field:

```tsx
import { useState } from "react";

import { PasswordInput, Stack, TextField } from "@voloux/ui";

export function SignIn({ onSignIn }: { readonly onSignIn: (user: string) => void }) {
  const [user, setUser] = useState("");

  return (
    <Stack gap={12}>
      <TextField
        autoCapitalize="none"
        autoComplete="username"
        autoCorrect={false}
        enterKeyHint="next"
        label="User name"
        onChange={setUser}
        spellCheck={false}
        value={user}
      />
      <PasswordInput
        enterKeyHint="go"
        label="Password"
        onSubmit={() => {
          onSignIn(user);
        }}
      />
    </Stack>
  );
}
```

- **Text that stays as it is:** `PasswordInput`, `OtpInput`, `TagInput`, `ColorPicker`, `DatePicker`, the phrase of an `AlertDialog`, and all fields that search or filter, such as `SearchInput` and `Combobox`, need no such props. `TextArea` takes `autoCapitalize`, `autoCorrect`, and `spellCheck`, too.
- **Enter key:** `enterKeyHint` names the key. `done`, `go`, and `search` also close the keyboard, as in apps. After the others it stays open, and the field keeps the focus. In components that use the key, it already says what it does, for example `search` in a `SearchInput` and `send` in a `ChatComposer`.

## Callbacks for Changes

`onChange` and every other callback that is named after a change, such as `onViewChange` or `onZoomChange`, reports real changes only, as the radio buttons and lists of a browser do:

- **Nothing new:** Choosing the chosen option again, a zoom at its limit, or a letter that a number field drops calls nothing. A panel still closes when its chosen option is pressed.
- **Changes that an app turns down:** A component compares with its `value`. When an app leaves `value` as it is, the component reports the next attempt again.
- **Actions:** Callbacks that are named after an action, such as `onSelect` of a `Sidebar` or `onSearch` of a `SearchInput`, report every press. An app can scroll back to the top when the open page is chosen once more.

## Configurable Advanced Interactions

Global interaction physics live under the `interaction` axis in `voloux.config.json`. Components and hooks read these settings from `useVolouxConfig()`, so a single config change governs gestures, drag-and-drop, resizing, scrubbing, haptics, and tactile audio across the application.

### Global `interaction` Configuration Sub-Axes

| Config Path               | Key Properties or Values                                                                                                                    | Governing Scope                                                          |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `interaction.gestures`    | `enabled`, `swipeThresholdPx`, `swipeVelocityPxPerSec`, `longPressDelayMs`, `doubleTapWindowMs`, `pinchZoom`, `rubberBand`, `pullToRefresh` | Swipeable rows, sheets, lightboxes, scroll containers, and gesture hooks |
| `interaction.dragAndDrop` | `enabled`, `activationDistancePx`, `touchLongPressToDrag`, `dropPreviewStyle` (`"line" \| "ghost" \| "slot"`), `autoScrollEdgePx`           | `SortableList`, `KanbanBoard`, and draggable item workflows              |
| `interaction.resizing`    | `enabled`, `handleHitWidthPx`, `snapToGridPx`, `doubleClickReset`, `showDimensionHud`                                                       | `SplitPane`, resizable panels, and `useResizeHandle`                     |
| `interaction.scrubbing`   | `enabled`, `sensitivity`, `fineMultiplier`, `coarseMultiplier`, `holdRepeatDelayMs`, `holdRepeatIntervalMs`                                 | `NumberInput`, `CurrencyInput`, `DurationPicker`, and `useScrubDrag`     |
| `interaction.haptics`     | Scalar enum: `"none" \| "subtle" \| "standard" \| "crisp"` (default `"standard"`)                                                           | Web Vibration API and native haptic feedback via `useTactileFeedback`    |
| `interaction.audio`       | Scalar enum: `"none" \| "subtle" \| "tactile"` (default `"none"`)                                                                           | Synthesized Web Audio cues synchronized with tactile events              |

_Source: `packages/ui/src/config/types/interaction_axis_config.ts`._

### Exported Interaction Hooks

Import these hooks directly from `@voloux/ui`. Each one honors its corresponding `interaction.*` configuration flags and automatically triggers `useTactileFeedback` on threshold crossings, snaps, and boundaries.

| Hook                 | Purpose                                                                                                           | Primary Return Values                                                              |
| -------------------- | ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `useSwipeGesture`    | Tracks directional pointer swipes with axis locking, velocity commit, and rubber-band damping                     | `offsetPx`, `isSwiping`, `direction`, `handlers`, `swipeDirections`, `touchAction` |
| `useResizeHandle`    | Drives pointer and keyboard resizing with grid snapping, double-click reset, and dimension HUD labels             | `isResizing`, `showHud`, `hudLabel`, `hitWidthPx`, `handlers`                      |
| `useScrubDrag`       | Supports drag-to-scrub numeric adjustments with `Shift` coarse and `Alt` fine multipliers plus hold-repeat timers | `isScrubbing`, `handlers`, `startHoldRepeat`, `stopHoldRepeat`                     |
| `usePinchPanZoom`    | Handles two-finger pinch scaling, wheel zoom, inertial panning, and double-tap zoom gestures                      | Zoom and pan state, `isEnabled`, pointer and wheel `handlers`                      |
| `usePullToRefresh`   | Manages top-of-scroll pull gestures with rubber-band resistance and refresh commit thresholds                     | `pullDistance`, `progress`, `isPulling`, `isReady`, `handlers`, `swipeDirections`  |
| `useLongPress`       | Fires timed press callbacks with movement cancellation and optional touch-only filtering                          | `isPressing`, `handlers`                                                           |
| `useDoubleTap`       | Detects single-tap versus double-tap gestures and resolves `"left"`, `"center"`, or `"right"` tap zones           | `handleTap`                                                                        |
| `useTactileFeedback` | Coordinates configured `interaction.haptics` and `interaction.audio` feedback for semantic events                 | `trigger`, `cancel`                                                                |

Two more hooks are about the keyboard. `useKeyboardShortcut({ combo: "Mod+K", handler })` listens for a shortcut or for a sequence of keys such as `"g i"`. In lists that let people remove items, `useFocusRecovery(containerRef)` moves keyboard focus to the next control when the focused one disappears, such as the remove button of a `Chip`. Components with removable items, such as `TagInput`, `FileUpload`, and `NotificationCenter`, already use it.

Two hooks from `@voloux/ui/forms` connect your own controls to a surrounding `FormField`: `useFormFieldValue(value)` tells the field which value the control shows, and `useFormFieldChange(onChange)` has the field check it after a change. The `README.md` of `FormField` contains a complete example.

_Source: `packages/ui/src/index.ts` and `packages/ui/src/hooks/*.ts`._

### Controls That Are Dragged Inside of Swipeable Containers

A drag belongs to the innermost element that handles it along its axis. A `Slider` in a `Drawer`, a `Carousel` in swipeable `Tabs`, or a `ColorPicker` in a `BottomSheet` therefore keep working, and the container moves only when the press starts beside them.

- **Custom controls** say which drags they handle with the CSS property that browsers need for touch input anyway: `touchAction: "none"` for all of them, `"pan-y"` for horizontal ones, and `"pan-x"` for vertical ones.
- **Custom swipeable areas** pass `touchAction` and `swipeDirections` from `useSwipeGesture` on to a `Box`. A finger scrolls as long as something under it can still scroll that way, and swipes otherwise.
- **Areas that are picked up** after a long press set `holdsTouch` on their `Box`: `false` at rest and `true` while they follow the finger.
- **Text** inside of a swipeable area can be selected with the mouse. Set `userSelect: "none"` where the mouse should swipe instead.

## Token Compilation, Contrast Auditing, and the `voloux-ui` CLI

Use the bundled `voloux-ui` binary to scaffold configs, validate schemas, compile static token artifacts, and enforce contrast compliance in CI.

### CLI Commands

1. **Initialize a starter configuration:** Generate `voloux.config.json` with a chosen preset (defaults to `"liquid-glass"`). The command exits with code `1` instead of replacing an existing file unless you pass `--force`, and it rejects unknown preset names.

   ```bash
   npx voloux-ui init --preset liquid-glass --out voloux.config.json
   ```

2. **Validate a configuration file:** Check required keys, unknown keys at every nesting level, color syntax, enum literals, and numeric ranges before committing or building. Each issue prints as `<JSON Pointer path>: <message>`; a missing file or malformed JSON prints a one-line error. All of these exit with code `1`.

   ```bash
   npx voloux-ui validate voloux.config.json
   ```

3. **Compile design tokens:** Emit `voloux.css`, `voloux.tokens.native.ts`, `voloux.schema.json`, and an optional `voloux.tailwind.css` file into `--out-dir` (defaults to `voloux-generated`). The Tailwind CSS v4 theme covers colors, radii, spacing with density, breakpoints, text sizes, font weights, font stacks, and easing curves, so `text-sm` or `p-4` match the components next to them.

   ```bash
   npx voloux-ui compile voloux.config.json --tailwind --out-dir ./src/generated/voloux
   ```

4. **Audit color contrast:** Evaluate WCAG 2.x ratios and APCA (Accessible Perceptual Contrast Algorithm) lightness contrast across light and dark ramps. Exits with code `1` if any foreground-background pair fails.

   ```bash
   npx voloux-ui audit-contrast voloux.config.json
   ```

### Programmatic Token API

Import token compilation, audit, and view classes from `@voloux/ui`, `@voloux/ui/config`, or `@voloux/ui/tokens` to integrate token generation into custom build pipelines:

```ts
import { ConfigController } from "@voloux/ui/config";
import {
  ContrastAuditController,
  NativeTokenModuleView,
  TailwindThemeCssView,
  TokenCompilerController,
  WebCssView,
} from "@voloux/ui/tokens";

import rawConfig from "./voloux.config.json";

const resolved = ConfigController.resolve(rawConfig);
const tokens = TokenCompilerController.compile(resolved);
const contrastReport = ContrastAuditController.audit(tokens);
const css = WebCssView.render(tokens);
const tailwindCss = TailwindThemeCssView.render(tokens);
const nativeModule = NativeTokenModuleView.render(tokens);
```

### Colors That Follow the Surface

Every surface publishes custom properties for the content drawn on it. Use them in your own components instead of fixed ramp steps, which can match the card behind them:

| Custom property                                  | Tailwind class            | Use it for                                                                 |
| ------------------------------------------------ | ------------------------- | -------------------------------------------------------------------------- |
| `--vx-backdrop`                                  | —                         | Cut-outs that show the surface behind, such as rings around avatars        |
| `--vx-fill-subtle`                               | `bg-fill-subtle`          | Chips, placeholders, and the hover state of plain buttons                  |
| `--vx-fill-medium`, `--vx-fill-strong`           | `bg-fill-medium`, …       | The hover and pressed states of shapes that already have a fill, or tracks |
| `--vx-fill-brand-subtle`, `…-medium`, `…-strong` | `bg-fill-brand-subtle`, … | Selected rows and drop targets                                             |

In TypeScript, `TonalFillResolver.resolve(schemeTokens, "medium", "brand")` returns the same reference with a fallback for the page. The React Native primitives resolve it too, and `useSurfaceVariables()` returns the plain values for other native views.

## Rich Text Editor

`RichTextEditor` provides a dependency-free rich text editing surface backed by a Markdown string value (`value`, `defaultValue`, and `onChange`). On web and Electron, the editor renders a WYSIWYG `contentEditable` document through `RichTextInputPrimitive`; on React Native, the same `RichTextEngineController` edits live-styled Markdown inside `TextInput` with matching toolbar actions and serialization.

### Markdown Contract and As-You-Type Formatting

The serializer preserves canonical CommonMark and GitHub Flavored Markdown across headings (`H1`–`H3`), paragraphs, bulleted lists, numbered lists, nested task lists, blockquotes, fenced code blocks, and dividers. Inline formatting covers bold, italic, strikethrough, inline code, links, and underline (`<u>text</u>`), while empty paragraphs serialize as `<br>` lines so blank spacing survives round trips.

Typing a Markdown trigger formats the block or span immediately:

- **Block triggers:** Start a line with `# `, `## `, `### `, `- `, `* `, `1. `, `[ ] `, `[x] `, `> `, ` ``` ` + **Enter**, or `---` to convert the current block.
- **Inline triggers:** Close `**bold**`, `*italic*`, `~~strike~~`, `` `code` ``, or `[label](https://example.com)` while typing, or type a bare URL followed by a space to autolink it.
- **Immediate revert:** Press **Backspace** directly after an as-you-type shortcut fires to restore the literal trigger characters.

### Toolbar, Slash Menu, Links, and Keyboard Shortcuts

Set `toolbar` to `"full"`, `"compact"`, or `"none"`; keyboard shortcuts remain active even without a visible toolbar. Type `/` at the start of a line or after whitespace to open the filterable block menu. Press `Mod+K` (or **Link**) to open the inline link panel. Pass `showCount` or `maxLength` to display the word and character footer.

| Capability              | Shortcut or Trigger                                            | Platform Notes                                                     |
| ----------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------ |
| Inline marks            | `Mod+B`, `Mod+I`, `Mod+U`, `Mod+Shift+X`, `Mod+E`              | Disabled inside code blocks; stored marks apply to upcoming text   |
| Block styles            | `Mod+Alt+0`–`3`, `Mod+Shift+7`–`9`, `Mod+Shift+.`, `Mod+Alt+C` | `Tab` and `Shift+Tab` indent or outdent list items                 |
| Links and tasks         | `Mod+K` (link panel), `Mod+Enter` (toggle task)                | `Mod+click` activates links via `onLinkActivate` or `openExternal` |
| History and plain paste | `Mod+Z`, `Mod+Shift+Z`, `Ctrl+Y`, `Mod+Shift+V`                | Coalesces rapid typing; strips HTML formatting on plain paste      |

_Source: `packages/ui/src/components/rich-text-editor/constants/rich_text_toolbar_actions.ts` and `packages/ui/src/core/rich-text/controllers/rich_text_engine_controller.ts`._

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
        <Path
          key={index}
          d={cmd.d}
          fill={cmd.fill ?? "none"}
          fillRule={cmd.fillRule}
          opacity={cmd.opacity}
          stroke={cmd.stroke}
          strokeDasharray={cmd.strokeDasharray}
          strokeDashoffset={cmd.strokeDashoffset}
          strokeLinecap={cmd.strokeLinecap}
          strokeLinejoin={cmd.strokeLinejoin}
          strokeWidth={cmd.strokeWidth}
        />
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

The adapter only draws. Charts, sparklines, and progress rings are made of lines, so pass on the stroke as well. The package applies the style, the accessible name, and animations around the drawing.

3. **Provide a clipboard adapter:** React Native has no built-in clipboard module, so components that copy (`CopyButton`, `CodeBlock`, `InlineCode`, `KeyValueList`, `ColorPicker`, and `StreamingMessage`) report a failed copy until the app supplies one through `ClipboardAdapterContext`. On web, components use the browser clipboard automatically; a provided adapter takes precedence.

```tsx
import * as Clipboard from "expo-clipboard";

import { ClipboardAdapterContext } from "@voloux/ui";

const clipboardAdapter = { writeText: (text: string) => Clipboard.setStringAsync(text) };

export function ClipboardRoot({ children }: { readonly children: React.ReactNode }) {
  return <ClipboardAdapterContext value={clipboardAdapter}>{children}</ClipboardAdapterContext>;
}
```

### Touches on React Native

Boxes get the same pointer events as on the web: they bubble, know where the box is, and can be captured. A finger scrolls while something under it can still scroll that way, unless a control handles the drag itself.

- **Scroll areas:** React Native lets a `ScrollView` move along while a control inside is dragged. `ScrollArea`, `ScrollViewPrimitive`, and boxes with `overflow: "auto"` stop doing so by themselves. Put `useNativeScrollArea` from `@voloux/ui/core` on a `ScrollView` or `FlatList` of your own that contains a `Slider`, a `SignaturePad`, or anything else that is dragged.
- **Presses:** React Native gives a finger to one view alone, so a control that is dragged in every direction keeps it from the `Pressable` around it. All components are still pressed there. Put `useNativePress` from `@voloux/ui/core` on a `Pressable` of your own.
- **Tooltips and hover cards** open while a finger rests on their trigger, as in a browser on a phone.
- **Reordering:** Before React Native 0.82, lists, boards, and weeks do not scroll by themselves while an item is dragged at their edge.

### Notifications and Dialogs on React Native

Dialogs, menus, and popovers open in a `Modal`, which takes every touch while it is open. A `Toast` does not: the root `VolouxProvider` draws it above the app, so the screen below stays usable and the keyboard stays open. While a dialog is open, its toasts move into that dialog.

- **A `Modal` of your own** covers the notifications. Put a `NativeOverlayOutlet` from `@voloux/ui/core` in it to show them there. Its [README](../../packages/ui/src/core/native-overlay/README.md) has an example.
- **Refs:** Components pass on views, not elements of a browser. Views are instances of `HTMLElement` since React Native 0.82, but only have a few of its members. Tell them apart with `BrowserNodeGuard` from `@voloux/ui/core`.

## Electron Desktop Integration

`@voloux/ui` exports a dedicated `"electron"` package condition across `@voloux/ui`, `@voloux/ui/motion`, `@voloux/ui/surface`, and `@voloux/ui/primitives`. All 126 components run cleanly under Electron's security defaults (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`) and over `file://` or custom protocol origins.

1. **Enable the `"electron"` condition:** Add `"electron"` ahead of `"browser"` in your bundler's `resolve.conditions` and extend `@voloux/quality/tsconfig/electron-react.json` in `tsconfig.json`.
2. **Bridge preload capabilities with `ElectronAdapter`:** Pass an `ElectronAdapter` to `<VolouxProvider electronAdapter={adapter} styleNonce={cspNonce}>` (or provide `ElectronAdapterContext`) to connect optional desktop capabilities exposed by your preload script.
   - **External links:** `openExternal(url)` lets `Link` and `PressablePrimitive` open external `http:`/`https:` URLs in the OS browser instead of navigating the Electron window.
   - **Clipboard and file dialogs:** `clipboard.writeText`, `openFileDialog`, and `getFilePath` connect `CopyButton`, `CodeBlock`, `FileUpload`, and `FilePickerPrimitive` to Electron native dialogs and `webUtils.getPathForFile`.
   - **Window chrome, theme, and menus:** `nativeTheme` synchronizes `scheme="system"` with OS appearance changes, while `windowControls` supplies `titleBarInsets` and focus state (`data-vx-window-focused`). `desktopDragRegion` applies `-webkit-app-region: drag` on `TopAppBar` and `Sidebar`, `contextMenu.showNativeMenu` bridges `ContextMenu` to native Electron menus, and `haptics.performFeedback` bridges tactile feedback on macOS.
   - **Strict CSP styling:** Pass `styleNonce` to `VolouxProvider` so injected `<style>` elements include the active `nonce` attribute without `unsafe-inline`.

## Internationalization and RTL Layout

`@voloux/ui/i18n` translates the texts that many components share, such as "Close", "Next month", and "Select all", and sets the language of dates, numbers, and prices. Import `VolouxI18nProvider`, `useVolouxMessages`, `formatMessage`, and `enMessages` from `@voloux/ui/i18n`, and load only the locale bundles your product requires from `@voloux/ui/i18n/locales/{en,es,fr,de,ja,zh,ar,he,pt,ko}`.

```tsx
import { VolouxI18nProvider } from "@voloux/ui/i18n";
import { arMessages } from "@voloux/ui/i18n/locales/ar";
import { VolouxProvider } from "@voloux/ui/surface";

import config from "./voloux.config.json";

export function LocalizedApp({ children }: { readonly children: React.ReactNode }) {
  return (
    <VolouxI18nProvider locale="ar" messages={arMessages}>
      <VolouxProvider config={{ ...config, layout: { ...config.layout, direction: "rtl" } }}>
        {children}
      </VolouxProvider>
    </VolouxI18nProvider>
  );
}
```

Many texts that belong to a single component have no message yet and stay English, such as "Show details" in an `Alert` or "Unified" and "Split" in a `DiffViewer`. Where a component has a prop for such a text, for example `ariaLabel`, `placeholder`, or `emptyText`, pass your own.

Setting `layout.direction` to `"rtl"` (or `"auto"` with `dir="rtl"`) flips horizontal keyboard navigation across tabs, menus, sliders, trees, and calendars, mirrors directional icons when `icons.autoMirrorDirectionalIcons` is `true`, and relies on CSS logical properties throughout. On React Native the setting mirrors the layout as well, whatever the language of the device.

- **Kept from left to right:** Code and diffs with their line numbers, clock times in `TimePicker`, the keys of `PinPad`, one-time codes, phone numbers and dial codes, keyboard shortcuts, hex colors, coordinates, and counters such as `+3`.
- **Mirrored icons:** Arrows, chevrons, and icons that show a direction of reading, such as `send`, `list-ul`, and `text-indent-left`. Checks, clocks, and media controls keep their shape. Set `mirrorInRtl` on an `Icon` to decide yourself.
- **Mixed languages:** Pass `dir="auto"` to `TextPrimitive` for a name or message that may be in another language, and `dir="ltr"` for a code or a signed number of your own.

## Semantic Testing Harnesses

`@voloux/ui/testing` exports `HarnessDomController` and 12 first-party component harnesses (`AlertDialogHarness`, `ButtonHarness`, `ComboboxHarness`, `CommandPaletteHarness`, `DataTableHarness`, `DropdownMenuHarness`, `FormFieldHarness`, `ModalHarness`, `SelectHarness`, `TabsHarness`, `ToastHarness`, and `TreeViewHarness`). Use harnesses to test user interactions through ARIA roles and semantic states rather than brittle internal DOM selectors.

```ts
import { ButtonHarness, SelectHarness } from "@voloux/ui/testing";

export function runCheckoutSmoke(root: HTMLElement): void {
  const regionSelect = new SelectHarness(root, "region-select");
  regionSelect.selectOptionByText("United States");

  const submitButton = new ButtonHarness(root, "submit-order");
  if (!submitButton.isDisabled()) {
    submitButton.press();
  }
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

| Symptom or Error                                              | Root Cause                                                                                                                                                                                                                                                                | Resolution                                                                                                                                               |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Unknown configuration property "<key>"`                      | `ConfigController.validate` rejects any key that `configSchema` does not define, at any nesting level                                                                                                                                                                     | Fix the typo (the message suggests the closest key) or move custom metadata outside `voloux.config.json`                                                 |
| Layout `gap` or `padding` has no effect                       | A string that is neither a step of the spacing scale (`"0"`, `"0.5"`, `"1"`, `"1.5"`, `"2"`, `"2.5"`, `"3"`, `"3.5"`, `"4"`, `"5"`, `"6"`, `"8"`, `"10"`, `"12"`, `"16"`, `"20"`, `"24"`), nor a size (`"xs"`, `"sm"`, `"md"`, `"lg"`, `"xl"`, `"2xl"`), nor a CSS length | Pass a step, a size, or pixels, and keep `geometry.spacingUnit` within `2`–`16`                                                                          |
| `ReferenceError: window is not defined` during SSR            | Application code accesses browser globals directly instead of reading `@voloux/ui/surface` hooks                                                                                                                                                                          | Use `useBreakpoint`, `useColorScheme`, and `VolouxProvider` with `injectGlobalCss` (SSR-safe without accessing `window` during initial render)           |
| `FAIL light <pair>: WCAG=..., APCA=...` from `audit-contrast` | Brand, neutral, or semantic override color fails the configured contrast target                                                                                                                                                                                           | Adjust `palette.brand`, `palette.neutral`, or `color.semantic.*`, or tune `color.contrast` in `voloux.config.json` and re-run `voloux-ui audit-contrast` |
| `useVolouxContext must be used inside a <VolouxProvider>.`    | A component or hook (`useVolouxConfig`, `useVolouxTokens`, `useColorScheme`) rendered outside `VolouxProvider`                                                                                                                                                            | Wrap the root application or test harness in `<VolouxProvider config={config}>`                                                                          |
| Icons render as empty boxes on React Native                   | Neither `VectorRendererAdapterContext` nor `IconAdapterContext` is provided                                                                                                                                                                                               | Provide a `VectorRendererAdapter` backed by `react-native-svg` at the app root                                                                           |
| Copy buttons never show "Copied" on React Native              | No `ClipboardAdapterContext` is provided, so the copy is reported as failed                                                                                                                                                                                               | Provide a `{ writeText }` adapter backed by `expo-clipboard` or `@react-native-clipboard/clipboard` at the app root                                      |
| CSP blocks injected styles in Electron                        | Strict `style-src` Content Security Policy omits `unsafe-inline` and `VolouxProvider` has no `styleNonce`                                                                                                                                                                 | Pass the per-document CSP nonce via `<VolouxProvider styleNonce={nonce}>`                                                                                |

_Source: `packages/ui/src/config/controllers/config_controller.ts`, `packages/ui/src/surface/hooks/use_voloux_context.ts`, and `packages/ui/src/primitives/components/icon/components/Icon.native.tsx`._
