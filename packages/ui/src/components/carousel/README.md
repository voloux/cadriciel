# `Carousel`

`Carousel` renders a horizontal slide carousel with controlled or uncontrolled index state, optional looping, autoplay, navigation controls, and pagination indicators. Exported from `@voloux/ui` and `@voloux/ui/collections`.

## Usage

```tsx
import { Carousel } from "@voloux/ui/collections";
import { VolouxProvider } from "@voloux/ui/surface";

export function Example() {
  return (
    <VolouxProvider config={{ preset: "elevated" }}>
      <Carousel slides={[]} />
    </VolouxProvider>
  );
}
```

## Props

| Name             | Type                        | Default     | Description                                                              |
| ---------------- | --------------------------- | ----------- | ------------------------------------------------------------------------ |
| `slides`         | `readonly CarouselSlide[]`  | Required    | Configures slides behavior                                               |
| `initialIndex`   | `number`                    | `undefined` | Configures initial index behavior                                        |
| `index`          | `number`                    | `undefined` | Configures index behavior                                                |
| `onIndexChange`  | `((index: number) => void)` | `undefined` | Callback invoked on index change                                         |
| `loop`           | `boolean`                   | `undefined` | Configures loop behavior                                                 |
| `autoPlayMs`     | `number`                    | `undefined` | Configures auto play ms behavior                                         |
| `showControls`   | `boolean`                   | `undefined` | Controls visibility of the controls                                      |
| `showIndicators` | `boolean`                   | `undefined` | Controls visibility of the indicators                                    |
| `ariaLabel`      | `string`                    | `undefined` | Accessible label exposed to assistive technologies                       |
| `id`             | `string`                    | `undefined` | Explicit element identifier used for label association and DOM targeting |
| `testId`         | `string`                    | `undefined` | Stable `data-testid` selector for automated tests                        |
| `style`          | `PrimitiveStyle`            | `undefined` | Inline style overrides merged onto the root element                      |
| `ref`            | `Ref<unknown>`              | `undefined` | Forwarded reference to the underlying host element                       |

_Source: `packages/ui/src/components/carousel/types/carousel_props.ts`._

## Responsibilities

- **Architecture and state:** Separates state in `CarouselModel`, behavior in `CarouselController`, and style resolution in `CarouselStyleResolver` under unidirectional `MVC` layer rules.
- **Configuration integration:** Reads `config.interaction.focusRing`, `config.interaction.gestures`, `config.interaction.hover`, `config.interaction.press`, `config.layout.direction`, `config.motion.reducedMotion` from the active `VolouxProvider` context.
- **Accessibility and keyboard support:** Automatically exposes `role="group"`, `role="region"`, `role="status"`, `role="tab"`, `role="tablist"`.
- **Cross-platform and `SSR` safety:** Renders deterministically across React Web, React Native, Electron, and server-side rendering without touching browser globals during initial render.
