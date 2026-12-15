import { Stack, Surface, Text } from "@voloux/ui";

import { commonArgTypes } from "../../constants/common-arg-types.js";

import type { Meta, StoryObj } from "@storybook/react-vite";

const TEXT_VARIANTS = ["body", "label", "caption", "overline"] as const;

const TEXT_SIZES = ["xs", "sm", "md", "lg", "xl"] as const;

const TEXT_TONES = [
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
  title: "Components/Typography/Text",
  component: Text,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Core typographic primitive for body prose, labels, captions, and overlines with semantic tones, tabular numerals, and expandable line clamping.",
      },
    },
  },
  argTypes: {
    variant: {
      control: "select",
      options: TEXT_VARIANTS,
      description: "Typographic role preset controlling default tracking, casing, and line height.",
      table: { category: "Appearance" },
    },
    size: {
      control: "select",
      options: TEXT_SIZES,
      description: "Font size step from the active typography scale.",
      table: { category: "Appearance" },
    },
    weight: {
      control: "select",
      options: ["regular", "medium", "semibold", "bold"],
      description: "Font weight token applied to the text run.",
      table: { category: "Appearance" },
    },
    tone: commonArgTypes.tone,
    muted: {
      control: "boolean",
      description: "Lowers foreground contrast for secondary or helper copy.",
      table: { category: "Appearance" },
    },
    align: {
      control: "select",
      options: ["left", "center", "right", "justify", "start", "end"],
      description: "Inline text alignment within the container.",
      table: { category: "Appearance" },
    },
    numberOfLines: {
      control: { type: "number", min: 0, max: 6, step: 1 },
      description: "Clamps text overflow to the specified number of lines when non-zero.",
      table: { category: "Appearance" },
    },
    expandable: {
      control: "boolean",
      description: "Adds an interactive toggle to expand clamped text.",
      table: { category: "Behavior" },
    },
    defaultExpanded: {
      control: "boolean",
      description: "Initial expanded state when expandable is enabled.",
      table: { category: "State" },
    },
    tabularNumerals: {
      control: "boolean",
      description: "Enables fixed-width tabular figures for aligned numeric metrics.",
      table: { category: "Appearance" },
    },
    selectable: {
      control: "boolean",
      description: "Controls whether users can highlight and copy the text.",
      table: { category: "Behavior" },
    },
    as: {
      control: "select",
      options: ["span", "p", "label", "strong", "em"],
      description: "Semantic HTML element rendered for the text node.",
      table: { category: "Accessibility" },
    },
    children: {
      control: "text",
      description: "Visible text content rendered inside the component.",
      table: { category: "Content" },
    },
    style: { table: { disable: true } },
  },
  args: {
    variant: "body",
    size: "md",
    weight: "regular",
    tone: "neutral",
    muted: false,
    tabularNumerals: false,
    selectable: true,
    children:
      "Voloux pairs perceptual OKLCH color ramps with crisp typographic rhythm across web and native targets.",
  },
} satisfies Meta<typeof Text>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const VariantsAndSizes: Story = {
  render: () => (
    <Stack gap="5">
      <Surface tier="raised" radius="lg" padding="4">
        <Stack gap="3">
          {TEXT_VARIANTS.map((variant) => (
            <Text key={variant} variant={variant}>
              {variant} — Consistent typographic hierarchy
            </Text>
          ))}
        </Stack>
      </Surface>
      <Surface tier="raised" radius="lg" padding="4">
        <Stack gap="2">
          {TEXT_SIZES.map((size) => (
            <Text key={size} size={size}>
              Size {size} — The quick brown fox jumps over the lazy dog.
            </Text>
          ))}
        </Stack>
      </Surface>
    </Stack>
  ),
};

export const TonesAndTabularNumerals: Story = {
  render: () => (
    <Stack gap="4">
      <Stack direction="horizontal" gap="3" wrap>
        {TEXT_TONES.map((tone) => (
          <Text key={tone} tone={tone} weight="semibold">
            {tone}
          </Text>
        ))}
        <Text muted>muted</Text>
      </Stack>
      <Surface tier="recessed" radius="md" padding="4">
        <Stack gap="4">
          <Text size="sm" tabularNumerals>
            Request latency: 012.48 ms
          </Text>
          <Text size="sm" tabularNumerals>
            Request latency: 198.04 ms
          </Text>
          <Text size="sm" tabularNumerals>
            Total requests: 19,200
          </Text>
        </Stack>
      </Surface>
    </Stack>
  ),
};

export const ClampedAndExpandable: Story = {
  render: () => (
    <Surface tier="raised" radius="lg" padding="4" style={{ maxWidth: 420 }}>
      <Text
        size="sm"
        numberOfLines={2}
        expandable
        expandLabel="Read more"
        collapseLabel="Show less"
      >
        Design tokens compile once from your brand configuration and drive every surface elevation,
        border contrast, interactive state, and typographic scale without hand-tuned overrides. When
        long passages appear in compact cards, expandable line clamping preserves layout density
        while keeping the full prose one press away.
      </Text>
    </Surface>
  ),
};
