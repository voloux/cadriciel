import { Avatar, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

const sizes = ["xs", "sm", "md", "lg", "xl", "xxl"] as const;
const shapes = ["circle", "squircle"] as const;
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
const presences = ["online", "busy", "away", "offline"] as const;

const samplePortraitSvg = `data:image/svg+xml;utf8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#6366f1"/><stop offset="100%" stop-color="#0ea5e9"/></linearGradient></defs><rect width="120" height="120" fill="url(#g)"/><circle cx="60" cy="46" r="22" fill="#e0e7ff"/><path d="M24 112c6-24 22-36 36-36s30 12 36 36" fill="#e0e7ff"/></svg>',
)}`;

const meta = {
  title: "Components/Media/Avatar",
  component: Avatar,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "User identity badge supporting portrait images, deterministic initials fallbacks, semantic color tones, presence dots, and story rings.",
      },
    },
  },
  argTypes: {
    src: {
      control: "text",
      description: "Image URL or data URI for the avatar portrait.",
      table: { category: "Content" },
    },
    alt: {
      control: "text",
      description: "Alternative text describing the avatar image.",
      table: { category: "Accessibility" },
    },
    name: {
      control: "text",
      description: "Full name used to derive fallback initials and accessible labels.",
      table: { category: "Content" },
    },
    size: {
      control: "select",
      options: sizes,
      description: "Diameter scale of the avatar.",
      table: { category: "Appearance" },
    },
    shape: {
      control: "select",
      options: shapes,
      description: "Mask geometry applied to the avatar frame.",
      table: { category: "Appearance" },
    },
    tone: {
      control: "select",
      options: tones,
      description: "Semantic color ramp applied to initials fallback and story ring accents.",
      table: { category: "Appearance" },
    },
    presence: {
      control: "select",
      options: presences,
      description: "Live availability badge displayed at the avatar corner.",
      table: { category: "State" },
    },
    storyRing: {
      control: "boolean",
      description: "Renders an outer highlight ring indicating unread updates or active stories.",
      table: { category: "Appearance" },
    },
    decorative: {
      control: "boolean",
      description: "Hides the avatar from assistive technologies when paired with visible text.",
      table: { category: "Accessibility" },
    },
    ariaLabel: {
      control: "text",
      description: "Explicit accessible label overriding the default name announcement.",
      table: { category: "Accessibility" },
    },
  },
  args: {
    src: samplePortraitSvg,
    alt: "Elena Rostova",
    name: "Elena Rostova",
    size: "lg",
    shape: "circle",
    tone: "brand",
    presence: "online",
    storyRing: false,
    decorative: false,
  },
} satisfies Meta<typeof Avatar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const SizesAndShapes: Story = {
  render: () => (
    <Stack gap="5">
      <Stack gap="2">
        <Text size="sm" weight="medium">
          Circle Sizes
        </Text>
        <Stack align="center" direction="horizontal" gap="4" wrap>
          {sizes.map((size) => (
            <Stack align="center" gap="1" key={size}>
              <Avatar name="Elena Rostova" shape="circle" size={size} src={samplePortraitSvg} />
              <Text size="xs" tone="secondary">
                {size}
              </Text>
            </Stack>
          ))}
        </Stack>
      </Stack>

      <Stack gap="2">
        <Text size="sm" weight="medium">
          Squircle Sizes
        </Text>
        <Stack align="center" direction="horizontal" gap="4" wrap>
          {sizes.map((size) => (
            <Stack align="center" gap="1" key={size}>
              <Avatar name="Marcus Vance" shape="squircle" size={size} />
              <Text size="xs" tone="secondary">
                {size}
              </Text>
            </Stack>
          ))}
        </Stack>
      </Stack>
    </Stack>
  ),
};

export const SemanticTones: Story = {
  render: () => (
    <Stack align="center" direction="horizontal" gap="4" wrap>
      {tones.map((tone) => (
        <Stack align="center" gap="1" key={tone}>
          <Avatar name={tone} size="lg" tone={tone} />
          <Text size="xs" tone="secondary">
            {tone}
          </Text>
        </Stack>
      ))}
    </Stack>
  ),
};

export const PresenceStates: Story = {
  render: () => (
    <Stack align="center" direction="horizontal" gap="5" wrap>
      {presences.map((presence) => (
        <Stack align="center" gap="1" key={presence}>
          <Avatar name="Sora Takahashi" presence={presence} size="lg" src={samplePortraitSvg} />
          <Text size="xs" tone="secondary">
            {presence}
          </Text>
        </Stack>
      ))}
    </Stack>
  ),
};

export const FallbacksAndStoryRing: Story = {
  render: () => (
    <Stack align="center" direction="horizontal" gap="5" wrap>
      <Stack align="center" gap="1">
        <Avatar name="Ada Lovelace" size="lg" storyRing />
        <Text size="xs" tone="secondary">
          Initials + Story Ring
        </Text>
      </Stack>
      <Stack align="center" gap="1">
        <Avatar name="Grace Hopper" presence="online" size="lg" src={samplePortraitSvg} storyRing />
        <Text size="xs" tone="secondary">
          Image + Story Ring
        </Text>
      </Stack>
      <Stack align="center" gap="1">
        <Avatar decorative size="lg" />
        <Text size="xs" tone="secondary">
          Empty Fallback
        </Text>
      </Stack>
    </Stack>
  ),
};
