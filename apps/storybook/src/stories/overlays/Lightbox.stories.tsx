import { useState } from "react";
import { fn } from "storybook/test";

import { Button, Lightbox, Stack, Text } from "@voloux/ui";

import { sampleMedia } from "../../constants/sample_media.js";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";

type LightboxItems = ComponentProps<typeof Lightbox>["items"];

const galleryItems: LightboxItems = [
  {
    id: "aurora-ridge",
    src: sampleMedia.landscapePhoto,
    alt: "Mountain ridge at sunset over deep blue sky",
    caption: "Aurora Ridge — Landscape elevation study (1 / 3)",
  },
  {
    id: "studio-portrait",
    src: sampleMedia.portraitPhoto,
    alt: "Violet and magenta studio portrait silhouette",
    caption: "Studio Portrait — Surface lighting test (2 / 3)",
  },
  {
    id: "cinema-still",
    src: sampleMedia.videoPoster,
    alt: "Dark cinema frame with ambient teal and violet glow",
    caption: "Cinema Still — High-contrast frame study (3 / 3)",
  },
];

const meta = {
  title: "Components/Overlays/Lightbox",
  component: Lightbox,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Fullscreen media gallery overlay with keyboard navigation, zoom controls, captions, and optional thumbnail strip.",
      },
    },
  },
  argTypes: {
    open: {
      control: "boolean",
      description: "Controls whether the lightbox overlay is visible.",
      table: { category: "State" },
    },
    initialIndex: {
      control: { type: "number", min: 0, max: 2, step: 1 },
      description: "Zero-based slide index shown when uncontrolled.",
      table: { category: "Behavior" },
    },
    minZoom: {
      control: { type: "number", min: 0.5, max: 2, step: 0.25 },
      description: "Minimum allowed zoom scale factor.",
      table: { category: "Behavior" },
    },
    maxZoom: {
      control: { type: "number", min: 1.5, max: 6, step: 0.5 },
      description: "Maximum allowed zoom scale factor.",
      table: { category: "Behavior" },
    },
    zoomStep: {
      control: { type: "number", min: 0.1, max: 1, step: 0.1 },
      description: "Increment applied when pressing zoom in or zoom out.",
      table: { category: "Behavior" },
    },
    showThumbnails: {
      control: "boolean",
      description: "Displays the bottom thumbnail strip for quick slide selection.",
      table: { category: "Appearance" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible name for the lightbox dialog.",
      table: { category: "Accessibility" },
    },
    onOpenChange: {
      action: "openChanged",
      description: "Called when the lightbox requests to open or close.",
      table: { category: "Events" },
    },
    onIndexChange: {
      action: "indexChanged",
      description: "Called with the new slide index when navigating between items.",
      table: { category: "Events" },
    },
  },
  args: {
    open: false,
    onOpenChange: fn(),
    items: galleryItems,
    initialIndex: 0,
    minZoom: 1,
    maxZoom: 3,
    zoomStep: 0.5,
    showThumbnails: true,
    ariaLabel: "Artwork gallery lightbox",
  },
} satisfies Meta<typeof Lightbox>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: function PlaygroundRender(args) {
    const baseOpen = args.open ?? false;
    const [openOverride, setOpenOverride] = useState<{
      readonly base: boolean;
      readonly value: boolean;
    }>({ base: baseOpen, value: baseOpen });
    const open = openOverride.base === baseOpen ? openOverride.value : baseOpen;
    const setOpen = (nextOpen: boolean): void => {
      setOpenOverride({ base: baseOpen, value: nextOpen });
    };

    return (
      <Stack direction="vertical" gap="3" align="start">
        <Button
          tone="brand"
          onPress={() => {
            setOpen(true);
          }}
        >
          Open Lightbox Gallery
        </Button>
        <Lightbox
          {...args}
          open={open}
          onOpenChange={(nextOpen) => {
            setOpen(nextOpen);
            args.onOpenChange?.(nextOpen);
          }}
        />
      </Stack>
    );
  },
};

export const ControlledGallery: Story = {
  render: function ControlledGalleryRender() {
    const [open, setOpen] = useState(false);
    const [index, setIndex] = useState(0);

    return (
      <Stack direction="vertical" gap="3" align="start">
        <Stack direction="horizontal" gap="2" wrap>
          {galleryItems.map((item, itemIndex) => (
            <Button
              key={item.id ?? item.alt}
              emphasis={index === itemIndex ? "solid" : "outline"}
              tone={index === itemIndex ? "brand" : "neutral"}
              onPress={() => {
                setIndex(itemIndex);
                setOpen(true);
              }}
            >
              View #{itemIndex + 1}
            </Button>
          ))}
        </Stack>
        <Text variant="caption" muted>
          Active index: {index + 1} of {galleryItems.length}
        </Text>
        <Lightbox
          open={open}
          onOpenChange={setOpen}
          items={galleryItems}
          index={index}
          onIndexChange={setIndex}
          showThumbnails
        />
      </Stack>
    );
  },
};

export const CustomZoomWithoutThumbnails: Story = {
  render: function CustomZoomWithoutThumbnailsRender() {
    const [open, setOpen] = useState(false);

    return (
      <Stack direction="vertical" gap="3" align="start">
        <Button
          emphasis="soft"
          onPress={() => {
            setOpen(true);
          }}
        >
          Open High-Zoom Viewer (No Thumbnails)
        </Button>
        <Lightbox
          open={open}
          onOpenChange={setOpen}
          items={galleryItems}
          initialIndex={1}
          minZoom={1}
          maxZoom={4}
          zoomStep={0.5}
          showThumbnails={false}
        />
      </Stack>
    );
  },
};
