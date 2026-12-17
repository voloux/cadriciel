import { Heading, Stack, Surface, Text } from "@voloux/ui";

import { commonArgTypes } from "../../constants/common_arg_types.js";

import type { Meta, StoryObj } from "@storybook/react-vite";

const HEADING_SIZES = [
  "displayLg",
  "displayMd",
  "displaySm",
  "xl",
  "lg",
  "md",
  "sm",
  "xs",
] as const;

const HEADING_TONES = [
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
  title: "Components/Typography/Heading",
  component: Heading,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Semantic section heading decoupled from visual scale, supporting display-to-xs sizing tiers, semantic tones, line clamping, and copyable anchor links.",
      },
    },
  },
  argTypes: {
    level: {
      control: "select",
      options: [1, 2, 3, 4, 5, 6],
      description: "Semantic heading outline level (`h1` through `h6`).",
      table: { category: "Accessibility" },
    },
    size: {
      control: "select",
      options: HEADING_SIZES,
      description: "Visual typographic scale independent of the semantic heading level.",
      table: { category: "Appearance" },
    },
    tone: commonArgTypes.tone,
    align: {
      control: "select",
      options: ["left", "center", "right", "justify", "start", "end"],
      description: "Text alignment within the heading block.",
      table: { category: "Appearance" },
    },
    numberOfLines: {
      control: { type: "number", min: 0, max: 4, step: 1 },
      description: "Clamps heading overflow to the specified number of lines when non-zero.",
      table: { category: "Appearance" },
    },
    selectable: {
      control: "boolean",
      description: "Controls whether users can select the heading text.",
      table: { category: "Behavior" },
    },
    anchorId: {
      control: "text",
      description: "Fragment identifier enabling deep-link anchor copying.",
      table: { category: "Accessibility" },
    },
    children: {
      control: "text",
      description: "Visible heading text content.",
      table: { category: "Content" },
    },
    style: { table: { disable: true } },
  },
  args: {
    level: 2,
    size: "lg",
    tone: "neutral",
    selectable: true,
    children: "Adaptive Surface Architecture",
  },
} satisfies Meta<typeof Heading>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const ScaleLadder: Story = {
  render: () => (
    <Surface tier="raised" radius="lg" padding="5">
      <Stack gap="4">
        {HEADING_SIZES.map((size) => (
          <Stack key={size} gap="2">
            <Text size="xs" muted>
              {size}
            </Text>
            <Heading level={2} size={size}>
              Voloux Design System
            </Heading>
          </Stack>
        ))}
      </Stack>
    </Surface>
  ),
};

export const WithAnchorLink: Story = {
  render: () => (
    <Surface tier="raised" radius="lg" padding="5">
      <Stack gap="3">
        <Heading
          level={2}
          size="md"
          anchorId="token-compilation"
          anchorHref="#token-compilation"
          copyAnchorLabel="Copy section link"
          copiedAnchorLabel="Link copied"
        >
          Token Compilation Pipeline
        </Heading>
        <Text muted size="sm">
          Hover or focus the heading to reveal the copyable anchor link.
        </Text>
      </Stack>
    </Surface>
  ),
};

export const SemanticTones: Story = {
  render: () => (
    <Stack gap="3">
      {HEADING_TONES.map((tone) => (
        <Heading key={tone} level={3} size="sm" tone={tone}>
          {tone} tone heading
        </Heading>
      ))}
    </Stack>
  ),
};
