import { useState } from "react";

import { Badge, Button, Card, Grid, Image, Stack, Text, VolouxProvider } from "@voloux/ui";
import { useColorScheme } from "@voloux/ui/surface";

import { ambientMeshBackground } from "../../constants/ambient-mesh-background.js";
import { sampleMedia } from "../../constants/sample-media.js";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactElement } from "react";

const emphases = ["solid", "soft", "outline", "ghost", "glass"] as const;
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
const tiers = ["canvas", "base", "raised", "overlay", "floating"] as const;
const elementTags = ["div", "article", "section", "aside"] as const;

const meta = {
  title: "Components/Collections/Card",
  component: Card,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Structured surface container with optional media, header, and footer slots, semantic tones, elevation tiers, and interactive selection states.",
      },
    },
  },
  argTypes: {
    as: {
      control: "select",
      options: elementTags,
      description: "Semantic HTML landmark element rendered for the card root.",
      table: { category: "Accessibility" },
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
    tier: {
      control: "select",
      options: tiers,
      description: "Surface elevation tier controlling background contrast and shadow.",
      table: { category: "Appearance" },
    },
    interactive: {
      control: "boolean",
      description: "Enables hover, focus, press ripple, and spring press interactions on the card.",
      table: { category: "Behavior" },
    },
    tilt: {
      control: "boolean",
      description: "Enables 3D perspective micro-tilt (±3.5°) tracking the pointer on hover.",
      table: { category: "Behavior" },
    },
    sheen: {
      control: "boolean",
      description: "Plays a diagonal specular sheen sweep across the card surface on hover.",
      table: { category: "Appearance" },
    },
    selected: {
      control: "boolean",
      description: "Highlights the card as selected in single- or multi-select collections.",
      table: { category: "State" },
    },
    disabled: {
      control: "boolean",
      description: "Disables interactive card presses and dims visual prominence.",
      table: { category: "State" },
    },
    padding: {
      control: { type: "number", min: 0, max: 40, step: 4 },
      description: "Internal content padding in pixels.",
      table: { category: "Appearance" },
    },
    radius: {
      control: { type: "number", min: 0, max: 32, step: 2 },
      description: "Corner radius of the card surface in pixels.",
      table: { category: "Appearance" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible label announced when the card is interactive.",
      table: { category: "Accessibility" },
    },
    onPress: {
      action: "pressed",
      description: "Callback invoked when an interactive card is activated.",
      table: { category: "Events" },
    },
    header: { table: { disable: true } },
    children: { table: { disable: true } },
    footer: { table: { disable: true } },
    media: { table: { disable: true } },
  },
  args: {
    as: "article",
    tone: "neutral",
    emphasis: "outline",
    tier: "raised",
    interactive: false,
    tilt: false,
    sheen: false,
    selected: false,
    disabled: false,
    padding: 16,
    radius: 12,
    header: (
      <Stack
        align="center"
        direction="horizontal"
        gap="3"
        justify="between"
        style={{ width: "100%" }}
      >
        <Text size="md" weight="semibold">
          Production Cluster
        </Text>
        <Badge tone="success">Healthy</Badge>
      </Stack>
    ),
    children: (
      <Text size="sm" tone="secondary">
        12 active nodes running in us-east-1 with 99.98% uptime over the last 30 days.
      </Text>
    ),
    footer: (
      <Stack
        align="center"
        direction="horizontal"
        gap="3"
        justify="between"
        style={{ width: "100%" }}
      >
        <Text size="xs" tone="secondary">
          Updated 2 minutes ago
        </Text>
        <Button emphasis="soft" size="sm" tone="brand">
          Inspect
        </Button>
      </Stack>
    ),
  },
} satisfies Meta<typeof Card>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const EmphasisAndTiers: Story = {
  render: () => (
    <Stack gap="6">
      <Stack gap="2">
        <Text size="sm" weight="medium">
          Emphasis Variants
        </Text>
        <Stack direction="horizontal" gap="4" wrap>
          {emphases.map((emphasis) => (
            <Card
              emphasis={emphasis}
              header={
                <Text size="sm" weight="semibold">
                  {emphasis}
                </Text>
              }
              key={emphasis}
              padding={16}
              style={{ minWidth: 160 }}
              tone="brand"
            >
              <Text size="xs" tone="secondary">
                Surface emphasis style
              </Text>
            </Card>
          ))}
        </Stack>
      </Stack>

      <Stack gap="2">
        <Text size="sm" weight="medium">
          Semantic Tones (Soft)
        </Text>
        <Stack direction="horizontal" gap="4" wrap>
          {tones.map((tone) => (
            <Card
              emphasis="soft"
              header={
                <Text size="sm" weight="semibold">
                  {tone}
                </Text>
              }
              key={tone}
              padding={16}
              style={{ minWidth: 160 }}
              tone={tone}
            >
              <Text size="xs" tone="secondary">
                Semantic tone
              </Text>
            </Card>
          ))}
        </Stack>
      </Stack>

      <Stack gap="2">
        <Text size="sm" weight="medium">
          Surface Tiers
        </Text>
        <Stack direction="horizontal" gap="4" wrap>
          {tiers.map((tier) => (
            <Card
              emphasis="outline"
              header={
                <Text size="sm" weight="semibold">
                  {tier}
                </Text>
              }
              key={tier}
              padding={16}
              style={{ minWidth: 160 }}
              tier={tier}
            >
              <Text size="xs" tone="secondary">
                Elevation tier
              </Text>
            </Card>
          ))}
        </Stack>
      </Stack>
    </Stack>
  ),
};

const plans = [
  {
    id: "starter",
    name: "Starter",
    price: "$19/mo",
    summary: "Up to 3 projects and 50 GB bandwidth.",
  },
  {
    id: "pro",
    name: "Pro",
    price: "$49/mo",
    summary: "Unlimited projects, SSO, and 1 TB bandwidth.",
  },
  {
    id: "enterprise",
    name: "Enterprise",
    price: "Custom",
    summary: "Dedicated cluster and 24/7 SLA support.",
  },
] as const;

export const InteractiveSelection: Story = {
  render: function InteractiveSelectionStory() {
    const [selectedId, setSelectedId] = useState<string>("pro");

    return (
      <Stack gap="4">
        <Text size="sm" tone="secondary">
          Selected plan: {selectedId}
        </Text>
        <Stack direction="horizontal" gap="4" wrap>
          {plans.map((plan) => (
            <Card
              ariaLabel={`Select ${plan.name} plan`}
              emphasis="outline"
              header={
                <Stack align="center" direction="horizontal" justify="between">
                  <Text size="md" weight="semibold">
                    {plan.name}
                  </Text>
                  <Text size="sm" weight="medium">
                    {plan.price}
                  </Text>
                </Stack>
              }
              interactive
              key={plan.id}
              onPress={() => {
                setSelectedId(plan.id);
              }}
              padding={16}
              selected={selectedId === plan.id}
              style={{ minWidth: 220 }}
              tone={selectedId === plan.id ? "brand" : "neutral"}
            >
              <Text size="sm" tone="secondary">
                {plan.summary}
              </Text>
            </Card>
          ))}
        </Stack>
      </Stack>
    );
  },
};

export const RichMediaAndDisabled: Story = {
  render: () => (
    <Stack direction="horizontal" gap="4" wrap>
      <Card
        footer={
          <Stack align="center" direction="horizontal" justify="between">
            <Badge tone="info">v2.4.0</Badge>
            <Button emphasis="soft" size="sm" tone="brand">
              View Release
            </Button>
          </Stack>
        }
        header={
          <Text size="md" weight="semibold">
            Design System Tokens
          </Text>
        }
        media={
          <Image
            alt="Landscape preview banner for Design System Tokens"
            aspectRatio="16 / 9"
            fit="cover"
            radius={0}
            src={sampleMedia.landscapePhoto}
            width="100%"
          />
        }
        padding={16}
        style={{ width: 280 }}
      >
        <Text size="sm" tone="secondary">
          Updated contrast ramps, glass material recipes, and adaptive typography scales.
        </Text>
      </Card>

      <Card
        disabled
        header={
          <Text size="md" weight="semibold">
            Archived Workspace
          </Text>
        }
        interactive
        padding={16}
        style={{ width: 280 }}
      >
        <Text size="sm" tone="secondary">
          This workspace is read-only and cannot be selected until restored by an administrator.
        </Text>
      </Card>
    </Stack>
  ),
};

function LiquidGlassOnMeshDemo(): ReactElement {
  const scheme = useColorScheme();
  const isDark = scheme === "dark";

  return (
    <VolouxProvider config={{ preset: "liquid-glass" }}>
      <div
        style={{
          padding: 32,
          borderRadius: 20,
          backgroundImage: isDark ? ambientMeshBackground.dark : ambientMeshBackground.light,
        }}
      >
        <Grid columns={2} gap="4">
          <Card
            emphasis="glass"
            header={
              <Stack align="center" direction="horizontal" justify="between">
                <Text size="md" weight="semibold">
                  Telemetry Cluster
                </Text>
                <Badge tone="success">Online</Badge>
              </Stack>
            }
            footer={
              <Button emphasis="glass" size="sm" tone="brand">
                Inspect Nodes
              </Button>
            }
          >
            <Text size="sm" tone="secondary">
              Glass cards refract the underlying mesh while maintaining readable contrast.
            </Text>
          </Card>

          <Card
            emphasis="glass"
            interactive
            tilt
            sheen
            header={
              <Stack align="center" direction="horizontal" justify="between">
                <Text size="md" weight="semibold">
                  Edge Gateway
                </Text>
                <Badge tone="brand">v2.4</Badge>
              </Stack>
            }
            footer={
              <Button emphasis="solid" size="sm" tone="brand">
                Deploy
              </Button>
            }
          >
            <Text size="sm" tone="secondary">
              Hover and press feedback shifts specular highlights, 3D tilt, and diagonal sheen
              across the card edge.
            </Text>
          </Card>
        </Grid>
      </div>
    </VolouxProvider>
  );
}

export const LiquidGlassOnMesh: Story = { render: () => <LiquidGlassOnMeshDemo /> };
