import { useState } from "react";

import { Banner, Button, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

const tones = [
  "neutral",
  "brand",
  "secondary",
  "accent",
  "success",
  "warning",
  "danger",
  "info",
] as const;
const emphases = ["solid", "soft", "outline", "ghost", "glass"] as const;

const meta = {
  title: "Components/Feedback/Banner",
  component: Banner,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Full-width system announcement bar with semantic tones, surface emphases, primary action button, and optional dismissal.",
      },
    },
  },
  argTypes: {
    title: {
      control: "text",
      description: "Primary headline for the announcement banner.",
      table: { category: "Content" },
    },
    description: {
      control: "text",
      description: "Supporting details displayed alongside or below the title.",
      table: { category: "Content" },
    },
    tone: {
      control: "select",
      options: tones,
      description: "Semantic color ramp applied from the active Voloux theme.",
      table: { category: "Appearance" },
    },
    emphasis: {
      control: "select",
      options: emphases,
      description: "Visual surface prominence level.",
      table: { category: "Appearance" },
    },
    actionLabel: {
      control: "text",
      description: "Label for the optional inline call-to-action button.",
      table: { category: "Content" },
    },
    dismissible: {
      control: "boolean",
      description: "Shows a dismiss button allowing users to hide the banner.",
      table: { category: "Behavior" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible landmark label for the banner region.",
      table: { category: "Accessibility" },
    },
    onAction: {
      action: "action",
      description: "Called when the inline action button is pressed.",
      table: { category: "Events" },
    },
    onDismiss: {
      action: "dismissed",
      description: "Called when the dismiss button is pressed.",
      table: { category: "Events" },
    },
  },
  args: {
    title: "Scheduled maintenance tonight",
    description:
      "Read-only mode will be active from 02:00 to 02:30 UTC while we upgrade storage nodes.",
    tone: "info",
    emphasis: "soft",
    actionLabel: "View status",
    dismissible: true,
  },
} satisfies Meta<typeof Banner>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const SemanticTones: Story = {
  render: () => (
    <Stack gap="3">
      {tones.map((tone) => (
        <Banner
          actionLabel="Details"
          description={`System announcement styled with the ${tone} tone.`}
          emphasis="soft"
          key={tone}
          title={`${tone.charAt(0).toUpperCase()}${tone.slice(1)} banner`}
          tone={tone}
        />
      ))}
    </Stack>
  ),
};

export const EmphasisVariants: Story = {
  render: () => (
    <Stack gap="3">
      {emphases.map((emphasis) => (
        <Banner
          actionLabel="Learn more"
          description={`Rendered with ${emphasis} surface emphasis.`}
          dismissible
          emphasis={emphasis}
          key={emphasis}
          title={`Emphasis: ${emphasis}`}
          tone="brand"
        />
      ))}
    </Stack>
  ),
};

function DismissibleBannerDemo() {
  const [visible, setVisible] = useState(true);
  const [actionCount, setActionCount] = useState(0);

  return (
    <Stack gap="3">
      {visible ? (
        <Banner
          actionLabel="Update now"
          description="Version 3.2 includes faster builds and improved keyboard navigation."
          dismissible
          emphasis="soft"
          onAction={() => {
            setActionCount((prev) => prev + 1);
          }}
          onDismiss={() => {
            setVisible(false);
          }}
          title="New version available"
          tone="success"
        />
      ) : (
        <Stack direction="horizontal" gap="3">
          <Text size="sm">Banner dismissed.</Text>
          <Button
            emphasis="outline"
            onPress={() => {
              setVisible(true);
            }}
            size="sm"
          >
            Restore Banner
          </Button>
        </Stack>
      )}
      <Text size="sm">Action clicked: {actionCount}</Text>
    </Stack>
  );
}

export const InteractiveDismissible: Story = { render: () => <DismissibleBannerDemo /> };
