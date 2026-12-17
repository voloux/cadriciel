import { Link, Stack, Text } from "@voloux/ui";

import { commonArgTypes } from "../../constants/common_arg_types.js";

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
const underlines = ["always", "hover", "none"] as const;

const meta = {
  title: "Components/Actions/Link",
  component: Link,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Accessible navigational hyperlink primitive with semantic tone ramps, configurable underline behavior, external-link affordances, and current-page indication.",
      },
    },
  },
  argTypes: {
    href: {
      control: "text",
      description: "Destination URL or in-page anchor target.",
      table: { category: "Content" },
    },
    external: {
      control: "boolean",
      description:
        "Opens in a new tab with safe `noopener noreferrer` attributes and an external indicator.",
      table: { category: "Behavior" },
    },
    underline: {
      control: "inline-radio",
      options: underlines,
      description: "Controls when the text underline decoration is visible.",
      table: { category: "Appearance" },
    },
    tone: commonArgTypes.tone,
    disabled: commonArgTypes.disabled,
    ariaCurrent: {
      control: "select",
      options: [false, true, "page", "step", "location", "date", "time"],
      description: "Marks the link as representing the current item within navigation.",
      table: { category: "Accessibility" },
    },
    children: {
      control: "text",
      description: "Visible link text content.",
      table: { category: "Content" },
    },
    onPress: {
      action: "pressed",
      description: "Callback invoked when the link is activated.",
      table: { category: "Events" },
    },
    style: { table: { disable: true } },
  },
  args: {
    children: "Read design token guidelines",
    href: "https://voloux.dev/docs/tokens",
    external: false,
    underline: "hover",
    tone: "brand",
    disabled: false,
  },
} satisfies Meta<typeof Link>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const UnderlineVariantsAndExternal: Story = {
  render: () => (
    <Stack gap="3">
      <Link href="#always" underline="always">
        Always underlined link
      </Link>
      <Link href="#hover" underline="hover">
        Underlined on hover
      </Link>
      <Link href="#none" underline="none">
        No underline link
      </Link>
      <Link external href="https://voloux.dev" underline="always">
        External documentation
      </Link>
      <Link disabled href="#disabled">
        Disabled link
      </Link>
    </Stack>
  ),
};

export const SemanticTones: Story = {
  render: () => (
    <Stack direction="horizontal" gap="4" wrap>
      {tones.map((tone) => (
        <Link href={`#${tone}`} key={tone} tone={tone} underline="always">
          {tone} link
        </Link>
      ))}
    </Stack>
  ),
};

export const InlineInProse: Story = {
  render: () => (
    <Text>
      Configure theme presets in{" "}
      <Link href="#config" tone="brand" underline="always">
        voloux.config.json
      </Link>{" "}
      or inspect contrast ratios in the{" "}
      <Link external href="https://voloux.dev/audit" tone="info" underline="hover">
        token audit guide
      </Link>
      .
    </Text>
  ),
};
