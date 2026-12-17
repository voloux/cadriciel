import { useState } from "react";

import { Button, Carousel, Stack, Surface, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";

type CarouselSlides = ComponentProps<typeof Carousel>["slides"];

const featureSlides: CarouselSlides = [
  {
    id: "slide-1",
    label: "Adaptive Surfaces",
    content: (
      <Surface padding="6" style={{ minHeight: 160 }} tier="raised">
        <Stack gap="2">
          <Text size="lg" weight="semibold">
            1. Adaptive Surface Tiers
          </Text>
          <Text size="sm" tone="secondary">
            Automatic contrast elevation across canvas, base, raised, overlay, and floating tiers.
          </Text>
        </Stack>
      </Surface>
    ),
  },
  {
    id: "slide-2",
    label: "Spring Physics",
    content: (
      <Surface padding="6" style={{ minHeight: 160 }} tier="raised">
        <Stack gap="2">
          <Text size="lg" weight="semibold">
            2. Deterministic Spring Physics
          </Text>
          <Text size="sm" tone="secondary">
            Interruptible gesture-driven transitions tuned for tactile responsiveness.
          </Text>
        </Stack>
      </Surface>
    ),
  },
  {
    id: "slide-3",
    label: "Accessibility First",
    content: (
      <Surface padding="6" style={{ minHeight: 160 }} tier="raised">
        <Stack gap="2">
          <Text size="lg" weight="semibold">
            3. Built-In Accessibility
          </Text>
          <Text size="sm" tone="secondary">
            Keyboard navigation, live region announcements, and WCAG AA contrast by default.
          </Text>
        </Stack>
      </Surface>
    ),
  },
];

const meta = {
  title: "Components/Collections/Carousel",
  component: Carousel,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Horizontal slide carousel with controlled or uncontrolled index state, optional looping, autoplay, navigation controls, and pagination indicators.",
      },
    },
  },
  argTypes: {
    initialIndex: {
      control: { type: "number", min: 0, max: 2, step: 1 },
      description: "Initial active slide index when uncontrolled.",
      table: { category: "State" },
    },
    loop: {
      control: "boolean",
      description: "Wraps navigation from the last slide back to the first.",
      table: { category: "Behavior" },
    },
    autoPlayMs: {
      control: { type: "number", min: 0, max: 8000, step: 500 },
      description: "Interval in milliseconds between automatic slide advances.",
      table: { category: "Behavior" },
    },
    showControls: {
      control: "boolean",
      description: "Displays previous and next navigation buttons.",
      table: { category: "Appearance" },
    },
    showIndicators: {
      control: "boolean",
      description: "Displays slide indicator dots beneath the viewport.",
      table: { category: "Appearance" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label identifying the carousel region.",
      table: { category: "Accessibility" },
    },
    onIndexChange: {
      action: "indexChanged",
      description: "Callback invoked when the active slide index changes.",
      table: { category: "Events" },
    },
    slides: { table: { disable: true } },
  },
  args: {
    slides: featureSlides,
    initialIndex: 0,
    loop: true,
    showControls: true,
    showIndicators: true,
    ariaLabel: "Feature highlights",
  },
} satisfies Meta<typeof Carousel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const ControlledNavigation: Story = {
  render: function ControlledNavigationStory() {
    const [activeIndex, setActiveIndex] = useState(0);

    return (
      <Stack gap="3" style={{ maxWidth: 520 }}>
        <Stack align="center" direction="horizontal" gap="2">
          {featureSlides.map((slide, idx) => (
            <Button
              emphasis={activeIndex === idx ? "solid" : "outline"}
              key={slide.id}
              onPress={() => {
                setActiveIndex(idx);
              }}
              size="sm"
              tone={activeIndex === idx ? "brand" : "neutral"}
            >
              {slide.label ?? `Slide ${String(idx + 1)}`}
            </Button>
          ))}
        </Stack>
        <Carousel
          ariaLabel="Controlled carousel"
          index={activeIndex}
          loop
          onIndexChange={setActiveIndex}
          showControls
          showIndicators
          slides={featureSlides}
        />
      </Stack>
    );
  },
};

export const MinimalNoControls: Story = {
  args: { loop: false, showControls: false, showIndicators: true },
};
