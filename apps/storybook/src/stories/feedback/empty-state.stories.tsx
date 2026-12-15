import { Button, EmptyState, Icon, Stack } from "@voloux/ui";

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

const meta = {
  title: "Components/Feedback/EmptyState",
  component: EmptyState,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Structured zero-data and error fallback container with optional illustration, semantic tone, and primary/secondary actions.",
      },
    },
  },
  argTypes: {
    title: {
      control: "text",
      description: "Primary heading describing why the view is empty.",
      table: { category: "Content" },
    },
    description: {
      control: "text",
      description: "Helpful guidance explaining how to populate or recover the view.",
      table: { category: "Content" },
    },
    compact: {
      control: "boolean",
      description: "Reduces vertical padding for inline cards and side panels.",
      table: { category: "Appearance" },
    },
    tone: {
      control: "select",
      options: tones,
      description: "Semantic color ramp applied to accent iconography and framing.",
      table: { category: "Appearance" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible landmark label for the empty-state region.",
      table: { category: "Accessibility" },
    },
  },
  args: {
    title: "No projects yet",
    description:
      "Create your first project to start tracking releases, environments, and team activity.",
    compact: false,
    tone: "neutral",
  },
} satisfies Meta<typeof EmptyState>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => (
    <EmptyState
      {...args}
      icon={<Icon name="folder2-open" size={32} tone={args.tone} />}
      primaryAction={
        <Button emphasis="solid" leadingIcon={<Icon name="plus-lg" size="sm" />} tone="brand">
          Create Project
        </Button>
      }
      secondaryAction={
        <Button emphasis="outline" tone="neutral">
          Import Repository
        </Button>
      }
    />
  ),
};

export const CompactAndStandard: Story = {
  render: () => (
    <Stack gap="5">
      <EmptyState
        description="Try adjusting your search query or clearing active filters."
        icon={<Icon name="search" size={32} tone="info" />}
        primaryAction={
          <Button emphasis="soft" size="sm" tone="brand">
            Reset Filters
          </Button>
        }
        title="No matching results"
        tone="info"
      />
      <EmptyState
        compact
        description="Invite teammates to collaborate in this channel."
        icon={<Icon name="inbox" size={28} tone="neutral" />}
        primaryAction={
          <Button emphasis="outline" size="sm">
            Invite Members
          </Button>
        }
        title="No messages yet"
        tone="neutral"
      />
    </Stack>
  ),
};

export const SemanticTones: Story = {
  render: () => (
    <Stack gap="4">
      <EmptyState
        compact
        description="Explore curated starter templates highlighted with the accent ramp."
        icon={<Icon name="stars" size={28} tone="accent" />}
        title="Ready to customize"
        tone="accent"
      />
      <EmptyState
        compact
        description="All incoming alerts have been triaged and resolved."
        icon={<Icon name="check-circle" size={28} tone="success" />}
        title="Inbox zero"
        tone="success"
      />
      <EmptyState
        compact
        description="Unable to load billing history while the upstream service is unreachable."
        icon={<Icon name="wifi-off" size={28} tone="danger" />}
        primaryAction={
          <Button emphasis="solid" size="sm" tone="danger">
            Retry Request
          </Button>
        }
        title="Connection error"
        tone="danger"
      />
    </Stack>
  ),
};
