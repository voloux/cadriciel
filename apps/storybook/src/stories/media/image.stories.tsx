import { useState } from "react";

import { Image, Stack, Surface, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";

const fits = ["cover", "contain"] as const;
const loadingModes = ["lazy", "eager"] as const;

const landscapeSvg = `data:image/svg+xml;utf8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0f172a"/><stop offset="55%" stop-color="#312e81"/><stop offset="100%" stop-color="#f97316"/></linearGradient></defs><rect width="640" height="360" fill="url(#sky)"/><circle cx="480" cy="110" r="36" fill="#fde68a"/><path d="M0 280 L140 165 L270 250 L410 140 L540 230 L640 190 L640 360 L0 360 Z" fill="#1e1b4b"/><path d="M0 310 L190 230 L340 295 L500 220 L640 275 L640 360 L0 360 Z" fill="#0f172a"/></svg>',
)}`;

const meta = {
  title: "Components/Media/Image",
  component: Image,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Responsive media container with aspect-ratio locking, object-fit control, placeholder surfaces, custom error fallbacks, and optional press interaction.",
      },
    },
  },
  argTypes: {
    src: {
      control: "text",
      description: "Image source URL or data URI.",
      table: { category: "Content" },
    },
    alt: {
      control: "text",
      description: "Alternative text describing the image for assistive technologies.",
      table: { category: "Accessibility" },
    },
    aspectRatio: {
      control: "text",
      description: "Aspect ratio string or numeric proportion applied to the image frame.",
      table: { category: "Appearance" },
    },
    fit: {
      control: "select",
      options: fits,
      description: "How the image scales inside its container box.",
      table: { category: "Appearance" },
    },
    width: {
      control: "number",
      description: "Explicit width in pixels or CSS size value.",
      table: { category: "Appearance" },
    },
    height: {
      control: "number",
      description: "Explicit height in pixels or CSS size value.",
      table: { category: "Appearance" },
    },
    placeholderColor: {
      control: "color",
      description: "Background fill displayed while the image loads or letterboxes.",
      table: { category: "Appearance" },
    },
    radius: {
      control: { type: "number", min: 0, max: 32, step: 2 },
      description: "Corner radius of the image frame in pixels.",
      table: { category: "Appearance" },
    },
    loading: {
      control: "select",
      options: loadingModes,
      description: "Browser image loading strategy.",
      table: { category: "Behavior" },
    },
    decorative: {
      control: "boolean",
      description: "Marks the image as purely decorative for assistive technologies.",
      table: { category: "Accessibility" },
    },
    onPress: {
      action: "pressed",
      description: "Callback invoked when the image is clicked or activated.",
      table: { category: "Events" },
    },
    onLoad: {
      action: "loaded",
      description: "Callback invoked when the image finishes loading.",
      table: { category: "Events" },
    },
    onError: {
      action: "errored",
      description: "Callback invoked when the image fails to load.",
      table: { category: "Events" },
    },
    fallback: { table: { disable: true } },
    style: { table: { disable: true } },
  },
  args: {
    src: landscapeSvg,
    alt: "Twilight mountain silhouette illustration",
    aspectRatio: "16 / 9",
    fit: "cover",
    width: 360,
    style: { maxWidth: "100%" },
    radius: 12,
    loading: "lazy",
    decorative: false,
  },
} satisfies Meta<typeof Image>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const FitAndAspectRatios: Story = {
  render: () => (
    <Stack direction="horizontal" gap="5" wrap>
      <Stack gap="2">
        <Text size="sm" weight="medium">
          Cover (16 / 9)
        </Text>
        <Image
          alt="Twilight mountain silhouette with cover fit"
          aspectRatio="16 / 9"
          fit="cover"
          radius={12}
          src={landscapeSvg}
          style={{ maxWidth: "100%" }}
          width={280}
        />
      </Stack>

      <Stack gap="2">
        <Text size="sm" weight="medium">
          Contain (1 / 1)
        </Text>
        <Image
          alt="Twilight mountain silhouette with contain fit"
          aspectRatio={1}
          fit="contain"
          placeholderColor="#1e293b"
          radius={12}
          src={landscapeSvg}
          width={200}
        />
      </Stack>
    </Stack>
  ),
};

const InteractivePressDemo = () => {
  const [pressCount, setPressCount] = useState(0);

  return (
    <Stack gap="3">
      <Image
        alt="Clickable twilight landscape"
        ariaLabel="Open twilight landscape preview"
        aspectRatio="16 / 9"
        onPress={() => {
          setPressCount((count) => count + 1);
        }}
        radius={12}
        src={landscapeSvg}
        style={{ maxWidth: "100%" }}
        width={320}
      />
      <Text size="sm" tone="secondary">
        Image pressed {pressCount} {pressCount === 1 ? "time" : "times"}.
      </Text>
    </Stack>
  );
};

export const InteractivePress: Story = { render: () => <InteractivePressDemo /> };

export const FallbackState: Story = {
  render: () => (
    <Image
      alt="Unavailable preview"
      aspectRatio="16 / 9"
      fallback={
        <Surface padding="4" tier="raised">
          <Text size="sm" tone="secondary">
            Preview unavailable
          </Text>
        </Surface>
      }
      radius={12}
      src="invalid://broken-image-source"
      style={{ maxWidth: "100%" }}
      width={320}
    />
  ),
};
