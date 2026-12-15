import { useState } from "react";

import { BackToTop, Button, Stack, Surface, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

const meta = {
  title: "Components/Navigation/BackToTop",
  component: BackToTop,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Floating return-to-top action with an optional radial scroll-progress indicator and threshold visibility.",
      },
    },
  },
  argTypes: {
    visible: {
      control: "boolean",
      description: "Controls whether the button is revealed.",
      table: { category: "State" },
    },
    progress: {
      control: { type: "range", min: 0, max: 1, step: 0.05 },
      description: "Normalized scroll progress (0–1) rendered as a radial ring around the button.",
      table: { category: "State" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label announced by assistive technologies.",
      table: { category: "Accessibility" },
    },
    disabled: {
      control: "boolean",
      description: "Disables interaction and dims visual emphasis.",
      table: { category: "State" },
    },
    style: { table: { disable: true } },
    onPress: {
      action: "pressed",
      description: "Called when the user activates the back-to-top button.",
      table: { category: "Events" },
    },
  },
  args: { visible: true, progress: 0.65, ariaLabel: "Back to top", disabled: false },
} satisfies Meta<typeof BackToTop>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => (
    <Surface
      padding="5"
      style={{ position: "relative", minHeight: 160, overflow: "hidden" }}
      tier="raised"
    >
      <Text size="sm">
        Adjust visible, progress (0 to 1), or disabled in Controls. Positioned inside this frame so
        it does not obscure Storybook Docs.
      </Text>
      <BackToTop {...args} style={{ position: "absolute" }} />
    </Surface>
  ),
};

export const InteractiveScrollProgress: Story = {
  render: function InteractiveScrollProgressRender() {
    const [progress, setProgress] = useState(0.45);
    const [pressCount, setPressCount] = useState(0);

    return (
      <Surface
        padding="5"
        style={{ position: "relative", minHeight: 200, overflow: "hidden" }}
        tier="raised"
      >
        <Stack gap="3">
          <Text size="sm">
            Simulated scroll progress: {Math.round(progress * 100)}% — BackToTop clicks:{" "}
            {pressCount}
          </Text>
          <Stack direction="horizontal" gap="2" wrap>
            <Button
              emphasis="outline"
              onPress={() => {
                setProgress((current) => Math.min(1, Number((current + 0.2).toFixed(2))));
              }}
              size="sm"
            >
              Scroll Down (+20%)
            </Button>
            <Button
              emphasis="ghost"
              onPress={() => {
                setProgress(0);
              }}
              size="sm"
            >
              Reset to Top
            </Button>
          </Stack>
        </Stack>

        <BackToTop
          onPress={() => {
            setProgress(0);
            setPressCount((count) => count + 1);
          }}
          progress={progress}
          style={{ position: "absolute" }}
          visible={progress > 0}
        />
      </Surface>
    );
  },
};

export const ProgressStagesAndDisabled: Story = {
  render: () => (
    <Stack direction="horizontal" gap="4" wrap>
      {[
        { label: "No Progress Ring", progress: undefined, disabled: false },
        { label: "25% Scrolled", progress: 0.25, disabled: false },
        { label: "75% Scrolled", progress: 0.75, disabled: false },
        { label: "Disabled", progress: 0.5, disabled: true },
      ].map((item) => (
        <Surface
          key={item.label}
          padding="4"
          style={{ position: "relative", width: 170, minHeight: 130, overflow: "hidden" }}
          tier="raised"
        >
          <Text size="xs" weight="medium">
            {item.label}
          </Text>
          <BackToTop
            disabled={item.disabled}
            progress={item.progress}
            style={{ position: "absolute" }}
            visible
          />
        </Surface>
      ))}
    </Stack>
  ),
};
