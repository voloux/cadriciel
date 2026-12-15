import { useState } from "react";

import { ImageCropper, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";

type ImageCropValue = Parameters<
  NonNullable<ComponentProps<typeof ImageCropper>["onCropChange"]>
>[0];

const studioPhotoSvg = `data:image/svg+xml;utf8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 360"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1d4ed8"/><stop offset="100%" stop-color="#7c3aed"/></linearGradient></defs><rect width="480" height="360" fill="url(#bg)"/><circle cx="240" cy="145" r="58" fill="#fde68a"/><rect x="130" y="215" width="220" height="110" rx="48" fill="#e0e7ff"/><circle cx="90" cy="80" r="24" fill="#ffffff" fill-opacity="0.2"/><circle cx="400" cy="285" r="34" fill="#ffffff" fill-opacity="0.16"/></svg>',
)}`;

const meta = {
  title: "Components/Media/ImageCropper",
  component: ImageCropper,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Interactive image framing control supporting aspect-ratio presets, circular avatar masks, zoom, rotation, and fine straightening.",
      },
    },
  },
  argTypes: {
    src: {
      control: "text",
      description: "Source image URL or data URI to crop.",
      table: { category: "Content" },
    },
    alt: {
      control: "text",
      description: "Alternative text describing the source image.",
      table: { category: "Accessibility" },
    },
    aspectRatio: {
      control: { type: "number", min: 0.5, max: 2.5, step: 0.1 },
      description: "Target width-to-height ratio of the crop frame.",
      table: { category: "Appearance" },
    },
    circularMask: {
      control: "boolean",
      description: "Applies a circular preview mask suitable for profile avatars.",
      table: { category: "Appearance" },
    },
    zoom: {
      control: { type: "number", min: 1, max: 3, step: 0.1 },
      description: "Controlled magnification factor.",
      table: { category: "State" },
    },
    rotation: {
      control: { type: "number", min: -180, max: 180, step: 15 },
      description: "Coarse rotation angle in degrees.",
      table: { category: "State" },
    },
    straightenAngle: {
      control: { type: "number", min: -45, max: 45, step: 1 },
      description: "Fine horizon adjustment angle in degrees.",
      table: { category: "State" },
    },
    minZoom: {
      control: { type: "number", min: 0.5, max: 1.5, step: 0.1 },
      description: "Minimum allowed magnification factor.",
      table: { category: "Behavior" },
    },
    maxZoom: {
      control: { type: "number", min: 2, max: 5, step: 0.5 },
      description: "Maximum allowed magnification factor.",
      table: { category: "Behavior" },
    },
    onCropChange: {
      action: "cropChanged",
      description: "Callback invoked with updated zoom, rotation, and offset values.",
      table: { category: "Events" },
    },
  },
  args: {
    src: studioPhotoSvg,
    alt: "Profile portrait subject",
    aspectRatio: 1,
    circularMask: false,
    zoom: 1.2,
    rotation: 0,
    straightenAngle: 0,
    minZoom: 1,
    maxZoom: 3,
  },
} satisfies Meta<typeof ImageCropper>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const CircularAvatarCrop: Story = {
  args: { aspectRatio: 1, circularMask: true, zoom: 1.4, ariaLabel: "Crop profile avatar" },
};

const ControlledCropReadoutDemo = () => {
  const [crop, setCrop] = useState<ImageCropValue>({
    zoom: 1.25,
    rotation: 0,
    straightenAngle: 0,
    offsetX: 0,
    offsetY: 0,
  });

  return (
    <Stack gap="3">
      <ImageCropper
        alt="Studio banner preview"
        aspectRatio={16 / 9}
        maxZoom={3}
        minZoom={1}
        onCropChange={setCrop}
        rotation={crop.rotation}
        src={studioPhotoSvg}
        straightenAngle={crop.straightenAngle}
        zoom={crop.zoom}
      />
      <Text size="xs" tone="secondary">
        Zoom: {crop.zoom.toFixed(2)}x | Rotation: {crop.rotation}deg | Straighten:{" "}
        {crop.straightenAngle}deg | Offset: ({Math.round(crop.offsetX)}, {Math.round(crop.offsetY)})
      </Text>
    </Stack>
  );
};

export const ControlledCropReadout: Story = { render: () => <ControlledCropReadoutDemo /> };
