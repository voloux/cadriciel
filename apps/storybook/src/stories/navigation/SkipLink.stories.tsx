import { useState } from "react";

import { SkipLink, Stack, Surface, Text } from "@voloux/ui";
import { useColorScheme, useVolouxTokens } from "@voloux/ui/surface";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactElement } from "react";

const meta = {
  title: "Components/Navigation/SkipLink",
  component: SkipLink,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Visually hidden keyboard bypass link that appears on focus to jump directly to a target page landmark.",
      },
    },
  },
  argTypes: {
    targetId: {
      control: "text",
      description: "DOM id of the destination landmark element to focus on activation.",
      table: { category: "Behavior" },
    },
    label: {
      control: "text",
      description: "Visible and accessible link text announced on keyboard focus.",
      table: { category: "Content" },
    },
    style: { table: { disable: true } },
    onPress: {
      action: "pressed",
      description: "Called when the skip link is activated.",
      table: { category: "Events" },
    },
  },
  args: { targetId: "main-content", label: "Skip to main content" },
} satisfies Meta<typeof SkipLink>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: function PlaygroundRender(args) {
    const [activatedCount, setActivatedCount] = useState(0);

    return (
      <Surface
        padding="5"
        style={{ position: "relative", minHeight: 160, overflow: "hidden" }}
        tier="raised"
      >
        <SkipLink
          {...args}
          onPress={() => {
            setActivatedCount((count) => count + 1);
            args.onPress?.();
          }}
        />
        <Stack gap="3">
          <Text size="sm" weight="medium">
            Keyboard Focus Reveal
          </Text>
          <Text size="sm">
            Click inside this preview and press Tab to reveal the visually hidden SkipLink at the
            top-left corner of the viewport. Activations: {activatedCount}
          </Text>
          <Surface id={args.targetId ?? "main-content"} padding="3" tier="base">
            <Text size="xs">Target landmark (#{args.targetId ?? "main-content"})</Text>
          </Surface>
        </Stack>
      </Surface>
    );
  },
};

export const CustomLabelAndTarget: Story = {
  render: () => (
    <Surface
      padding="5"
      style={{ position: "relative", minHeight: 150, overflow: "hidden" }}
      tier="raised"
    >
      <SkipLink label="Skip directly to search results" targetId="search-results" />
      <Stack gap="3">
        <Text size="sm">
          Press Tab to focus the customized skip link targeting #search-results.
        </Text>
        <Surface id="search-results" padding="3" tier="base">
          <Text size="xs">Search results landmark (#search-results)</Text>
        </Surface>
      </Stack>
    </Surface>
  ),
};

function InlineVisiblePreviewDemo(): ReactElement {
  const scheme = useColorScheme();
  const tokens = useVolouxTokens();
  const brandRamp = tokens[scheme].ramps.brand;

  return (
    <Surface padding="5" tier="raised">
      <Stack gap="3">
        <Text size="sm">
          Static visual preview overriding the hidden position so the skip link styling can be
          inspected without keyboard focus.
        </Text>
        <div>
          <SkipLink
            label="Skip to main content"
            style={{
              position: "relative",
              transform: "none",
              width: "auto",
              height: "auto",
              margin: 0,
              paddingInline: 16,
              paddingBlock: 10,
              overflow: "visible",
              opacity: 1,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 8,
              backgroundColor: brandRamp.step9,
              color: brandRamp.onSolid,
              textDecoration: "none",
              fontWeight: 600,
            }}
            targetId="preview-main"
          />
        </div>
      </Stack>
    </Surface>
  );
}

export const InlineVisiblePreview: Story = { render: () => <InlineVisiblePreviewDemo /> };
