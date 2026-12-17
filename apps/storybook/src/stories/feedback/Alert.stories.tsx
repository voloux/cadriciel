import { Alert, Button, Stack, Surface, Text, VolouxProvider } from "@voloux/ui";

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
  title: "Components/Feedback/Alert",
  component: Alert,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Inline contextual status callout supporting semantic tones, surface emphases, expandable diagnostic details, and action slots.",
      },
    },
  },
  argTypes: {
    title: {
      control: "text",
      description: "Primary alert headline summarizing the status or issue.",
      table: { category: "Content" },
    },
    description: {
      control: "text",
      description: "Supporting body copy explaining context or next steps.",
      table: { category: "Content" },
    },
    detailsLabel: {
      control: "text",
      description: "Disclosure toggle label for expandable diagnostic details.",
      table: { category: "Content" },
    },
    defaultDetailsOpen: {
      control: "boolean",
      description: "Whether the expandable details panel starts open.",
      table: { category: "State" },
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
    role: {
      control: "select",
      options: ["alert", "status"],
      description: "ARIA live-region role controlling announcement urgency.",
      table: { category: "Accessibility" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible name for the alert region when needed.",
      table: { category: "Accessibility" },
    },
  },
  args: {
    title: "Payment method expiring soon",
    description:
      "Your Visa ending in 4242 expires next month. Update billing details to avoid service interruption.",
    tone: "warning",
    emphasis: "soft",
    role: "alert",
    defaultDetailsOpen: false,
  },
} satisfies Meta<typeof Alert>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const SemanticTones: Story = {
  render: () => (
    <Stack gap="3">
      {tones.map((tone) => (
        <Alert
          description={`Inline alert message for the ${tone} semantic tone.`}
          emphasis="soft"
          key={tone}
          title={`${tone.charAt(0).toUpperCase()}${tone.slice(1)} alert`}
          tone={tone}
        />
      ))}
    </Stack>
  ),
};

export const ExpandableDetails: Story = {
  render: () => (
    <Stack gap="4">
      <Alert
        defaultDetailsOpen={false}
        description="Two checks failed during the production deployment pipeline."
        details={
          <Stack gap="1">
            <Text size="sm">1. Migration 20261215_add_index timed out after 30s.</Text>
            <Text size="sm">2. Health probe on us-west-2 returned HTTP 503.</Text>
          </Stack>
        }
        detailsLabel="Diagnostic details"
        emphasis="soft"
        title="Deployment blocked"
        tone="danger"
      />
      <Alert
        defaultDetailsOpen
        description="All 148 integration tests passed across 4 shards."
        details={<Text size="sm">Total runtime: 1m 42s · Cache hit rate: 94%</Text>}
        detailsLabel="Run summary"
        emphasis="outline"
        title="Verification succeeded"
        tone="success"
      />
    </Stack>
  ),
};

export const WithActionsAndEmphasis: Story = {
  render: () => (
    <Stack gap="3">
      <Alert
        action={
          <Button emphasis="solid" size="sm" tone="brand">
            Reconnect
          </Button>
        }
        description="Your OAuth session with GitHub expired."
        emphasis="soft"
        title="Integration disconnected"
        tone="info"
      />
      <Alert
        action={
          <Button emphasis="outline" size="sm" tone="danger">
            Retry Sync
          </Button>
        }
        description="Unable to reach the primary replica after 3 attempts."
        emphasis="outline"
        title="Sync error"
        tone="danger"
      />
    </Stack>
  ),
};

export const DarkMode: Story = {
  render: () => (
    <VolouxProvider config={{ color: { scheme: "dark" } }}>
      <Surface padding="5" radius="lg" tier="canvas">
        <Stack gap="3">
          <Alert
            description="Semantic accent ramp tuned for dark-mode surfaces."
            emphasis="soft"
            title="Accent announcement"
            tone="accent"
          />
          <Alert
            description="All production health checks passed."
            emphasis="soft"
            title="Cluster healthy"
            tone="success"
          />
          <Alert
            description="Primary replica exceeded latency threshold."
            emphasis="outline"
            title="Elevated latency"
            tone="danger"
          />
        </Stack>
      </Surface>
    </VolouxProvider>
  ),
};

export const HighContrast: Story = {
  render: () => (
    <VolouxProvider config={{ color: { scheme: "dark", contrast: "apca-strict" } }}>
      <Surface padding="5" radius="lg" tier="canvas">
        <Stack gap="3">
          <Alert
            description="APCA-strict contrast mode boosts border clarity and foreground luminance."
            emphasis="soft"
            title="High-contrast warning"
            tone="warning"
          />
          <Alert
            description="Critical alert verified against APCA-strict readability targets."
            emphasis="solid"
            title="Action required"
            tone="danger"
          />
        </Stack>
      </Surface>
    </VolouxProvider>
  ),
};
