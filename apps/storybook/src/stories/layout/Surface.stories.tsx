import { useState } from "react";

import { Badge, Grid, Heading, Stack, Surface, Text, VolouxProvider } from "@voloux/ui";
import { useColorScheme } from "@voloux/ui/surface";

import { ambientMeshBackground } from "../../constants/ambient_mesh_background.js";
import { commonArgTypes } from "../../constants/common_arg_types.js";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactElement } from "react";

const SURFACE_TIERS = [
  "canvas",
  "base",
  "raised",
  "floating",
  "overlay",
  "recessed",
  "inverted",
] as const;

const SURFACE_EMPHASES = ["solid", "soft", "outline", "ghost", "glass"] as const;

const SURFACE_TONES = [
  "neutral",
  "brand",
  "secondary",
  "accent",
  "success",
  "warning",
  "danger",
  "info",
] as const;

const SURFACE_STATES = [
  "rest",
  "hover",
  "press",
  "focus",
  "selected",
  "disabled",
  "loading",
  "invalid",
] as const;

const SPACING_TOKENS = ["1", "2", "3", "4", "5", "6"] as const;

const meta = {
  title: "Components/Layout/Surface",
  component: Surface,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Foundational material primitive that renders elevation tiers, semantic emphasis levels, interactive states, and liquid-glass physics backed by Voloux design tokens.",
      },
    },
  },
  argTypes: {
    tier: {
      control: "select",
      options: SURFACE_TIERS,
      description: "Elevation depth tier within the surface hierarchy.",
      table: { category: "Appearance" },
    },
    emphasis: commonArgTypes.emphasis,
    tone: commonArgTypes.tone,
    state: {
      control: "select",
      options: SURFACE_STATES,
      description: "Forced visual interaction state for inspection or composition.",
      table: { category: "State" },
    },
    interactive: {
      control: "boolean",
      description: "Enables hover, press, and focus feedback on the surface.",
      table: { category: "Behavior" },
    },
    radius: {
      control: "select",
      options: ["none", "xs", "sm", "md", "lg", "xl", "full"],
      description: "Corner radius token applied to the surface border.",
      table: { category: "Appearance" },
    },
    padding: {
      control: "select",
      options: SPACING_TOKENS,
      description: "Semantic spacing token applied as inner surface padding.",
      table: { category: "Appearance" },
    },
    pointerAngle: {
      control: { type: "range", min: 0, max: 360, step: 15 },
      description: "Specular highlight lighting angle in degrees for glass surfaces.",
      table: { category: "Appearance" },
    },
    tilt: {
      control: "boolean",
      description: "Enables 3D perspective micro-tilt (±3.5°) tracking the pointer on hover.",
      table: { category: "Behavior" },
    },
    sheen: {
      control: "boolean",
      description: "Plays a diagonal specular sheen sweep across the surface on hover.",
      table: { category: "Appearance" },
    },
    disabled: commonArgTypes.disabled,
    loading: {
      control: "boolean",
      description: "Applies loading surface state styling.",
      table: { category: "State" },
    },
    selected: {
      control: "boolean",
      description: "Marks the surface as currently selected.",
      table: { category: "State" },
    },
    invalid: {
      control: "boolean",
      description: "Highlights the surface with invalid validation styling.",
      table: { category: "State" },
    },
    as: {
      control: "select",
      options: ["div", "section", "article", "header", "footer", "nav", "main", "aside", "span"],
      description: "Semantic HTML element rendered for the surface container.",
      table: { category: "Accessibility" },
    },
    children: { table: { disable: true } },
    style: { table: { disable: true } },
  },
  args: {
    tier: "raised",
    emphasis: "soft",
    tone: "neutral",
    radius: "lg",
    padding: "5",
    interactive: false,
    tilt: false,
    sheen: false,
    disabled: false,
    loading: false,
    selected: false,
    invalid: false,
    children: (
      <Stack gap="6">
        <Heading level={4} size="sm">
          Surface container
        </Heading>
        <Text muted size="sm">
          Adaptive elevation, border, and specular surface styling backed by Voloux tokens.
        </Text>
      </Stack>
    ),
  },
} satisfies Meta<typeof Surface>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const TierHierarchy: Story = {
  render: () => (
    <Grid minColumnWidth={200} gap="4">
      {SURFACE_TIERS.map((tier) => (
        <Surface key={tier} tier={tier} radius="lg" padding="4">
          <Stack gap="4">
            <Text weight="semibold" size="sm">
              {tier}
            </Text>
            <Text muted size="xs">
              Surface tier: {tier}
            </Text>
          </Stack>
        </Surface>
      ))}
    </Grid>
  ),
};

export const EmphasesAndTones: Story = {
  render: () => (
    <Stack gap="5">
      <Grid minColumnWidth={160} gap="3">
        {SURFACE_EMPHASES.map((emphasis) => (
          <Surface
            key={emphasis}
            tier="raised"
            emphasis={emphasis}
            tone="brand"
            radius="md"
            padding="4"
          >
            <Stack gap="2">
              <Text weight="semibold" size="sm">
                {emphasis}
              </Text>
              <Text muted size="xs">
                Brand emphasis
              </Text>
            </Stack>
          </Surface>
        ))}
      </Grid>
      <Grid minColumnWidth={160} gap="3">
        {SURFACE_TONES.map((tone) => (
          <Surface key={tone} tier="raised" emphasis="soft" tone={tone} radius="md" padding="4">
            <Text weight="semibold" size="sm">
              {tone}
            </Text>
          </Surface>
        ))}
      </Grid>
    </Stack>
  ),
};

function InteractiveStatesDemo() {
  const [selectedCard, setSelectedCard] = useState<string>("alpha");
  const [pressCount, setPressCount] = useState(0);

  return (
    <Stack gap="4">
      <Text muted size="sm">
        Selected card: {selectedCard} · Presses: {pressCount}
      </Text>
      <Grid minColumnWidth={200} gap="3">
        {(["alpha", "beta"] as const).map((cardId) => (
          <Surface
            key={cardId}
            tier="raised"
            emphasis="soft"
            tone="brand"
            radius="lg"
            padding="4"
            interactive
            selected={selectedCard === cardId}
            accessibilityRole="button"
            accessibilityLabel={`Select ${cardId} surface`}
            onPress={() => {
              setSelectedCard(cardId);
              setPressCount((count) => count + 1);
            }}
          >
            <Stack direction="horizontal" align="center" justify="between" gap="2">
              <Text weight="semibold" size="sm">
                Option {cardId}
              </Text>
              {selectedCard === cardId ? <Badge tone="brand">Selected</Badge> : null}
            </Stack>
          </Surface>
        ))}
        <Surface
          tier="raised"
          emphasis="outline"
          tone="danger"
          radius="lg"
          padding="4"
          state="invalid"
        >
          <Text weight="semibold" size="sm">
            Invalid state
          </Text>
        </Surface>
        <Surface tier="raised" emphasis="soft" radius="lg" padding="4" state="disabled">
          <Text weight="semibold" size="sm">
            Disabled state
          </Text>
        </Surface>
        <Surface tier="raised" emphasis="soft" radius="lg" padding="4" state="loading">
          <Text weight="semibold" size="sm">
            Loading state
          </Text>
        </Surface>
      </Grid>
    </Stack>
  );
}

export const InteractiveStates: Story = { render: () => <InteractiveStatesDemo /> };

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
        <Grid minColumnWidth={200} gap="4">
          {(["base", "raised", "floating"] as const).map((tier) => (
            <Surface
              key={tier}
              tier={tier}
              emphasis="glass"
              radius="lg"
              padding="5"
              interactive
              tilt
              sheen
            >
              <Stack gap="2">
                <Heading level={4} size="sm">
                  Glass {tier}
                </Heading>
                <Text size="sm" muted>
                  Backdrop blur, fresnel rim, 3D micro-tilt, cursor spotlight, and hover sheen over
                  an ambient mesh.
                </Text>
              </Stack>
            </Surface>
          ))}
        </Grid>
      </div>
    </VolouxProvider>
  );
}

export const LiquidGlassOnMesh: Story = { render: () => <LiquidGlassOnMeshDemo /> };
