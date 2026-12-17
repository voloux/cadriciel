import { useState } from "react";

import { BottomSheet, Button, Stack, Surface, Text, VolouxProvider } from "@voloux/ui";
import { useColorScheme } from "@voloux/ui/surface";

import { ambientMeshBackground } from "../../constants/ambient_mesh_background.js";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactElement } from "react";

const meta = {
  title: "Components/Overlays/BottomSheet",
  component: BottomSheet,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Draggable bottom-edge sheet supporting multi-detent snap points, backdrop blur, and persistent modal flows.",
      },
    },
  },
  argTypes: {
    children: { table: { disable: true } },
    open: {
      control: "boolean",
      description: "Controls whether the bottom sheet is open.",
      table: { category: "State" },
    },
    title: { control: "text", description: "Sheet header title.", table: { category: "Content" } },
    description: {
      control: "text",
      description: "Secondary description rendered under the header title.",
      table: { category: "Content" },
    },
    initialDetentIndex: {
      control: { type: "number", min: 0, max: 2, step: 1 },
      description: "Index into the detents array used when the sheet opens.",
      table: { category: "Behavior" },
    },
    closeOnBackdrop: {
      control: "boolean",
      description: "Allows dismissing the sheet by pressing the backdrop.",
      table: { category: "Behavior" },
    },
    backdropBlur: {
      control: "boolean",
      description: "Applies a blur filter to the dimmed backdrop behind the sheet.",
      table: { category: "Appearance" },
    },
    portalDisabled: {
      control: "boolean",
      description: "Renders inline instead of portaling into document.body.",
      table: { category: "Behavior" },
    },
    onOpenChange: {
      action: "openChanged",
      description: "Called when the sheet requests to open or close.",
      table: { category: "Events" },
    },
    onDetentChange: {
      action: "detentChanged",
      description: "Called with the new detent index when snapped to another height.",
      table: { category: "Events" },
    },
  },
  args: {
    open: false,
    title: "Filter Results",
    description: "Adjust date range, status, and owner filters.",
    detents: [0.45, 0.85],
    initialDetentIndex: 0,
    closeOnBackdrop: true,
    backdropBlur: false,
    portalDisabled: false,
  },
} satisfies Meta<typeof BottomSheet>;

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
          Open Bottom Sheet
        </Button>
        <BottomSheet
          {...args}
          open={open}
          onOpenChange={(nextOpen) => {
            setOpen(nextOpen);
            args.onOpenChange?.(nextOpen);
          }}
        >
          <Stack direction="vertical" gap="3">
            <Text>
              Drag the sheet handle or press outside the sheet to dismiss. Use detents to offer peek
              and expanded heights.
            </Text>
            <Stack direction="horizontal" gap="2" justify="end">
              <Button
                emphasis="ghost"
                onPress={() => {
                  setOpen(false);
                }}
              >
                Reset
              </Button>
              <Button
                tone="brand"
                onPress={() => {
                  setOpen(false);
                }}
              >
                Apply Filters
              </Button>
            </Stack>
          </Stack>
        </BottomSheet>
      </Stack>
    );
  },
};

export const MultiDetent: Story = {
  render: function MultiDetentRender() {
    const [open, setOpen] = useState(false);
    const [detentIndex, setDetentIndex] = useState(1);
    const detents = [0.35, 0.65, 0.92] as const;

    return (
      <Stack direction="vertical" gap="3" align="start">
        <Stack direction="horizontal" gap="3" align="center">
          <Button
            tone="brand"
            onPress={() => {
              setOpen(true);
            }}
          >
            Open Multi-Detent Sheet
          </Button>
          <Text variant="caption" muted>
            Last detent index: {detentIndex} ({Math.round((detents[detentIndex] ?? 0.65) * 100)}%)
          </Text>
        </Stack>
        <BottomSheet
          open={open}
          onOpenChange={setOpen}
          detents={detents}
          initialDetentIndex={detentIndex}
          onDetentChange={setDetentIndex}
          title="Location Details"
          description="Three snap points: peek (35%), half (65%), and full (92%)."
        >
          <Stack direction="vertical" gap="3">
            <Surface tier="raised" padding="3" radius="md">
              <Text weight="semibold">North Terminal Hub</Text>
              <Text variant="caption" muted>
                412 Market Street · Open until 22:00
              </Text>
            </Surface>
            <Button
              emphasis="outline"
              onPress={() => {
                setOpen(false);
              }}
            >
              Close Sheet
            </Button>
          </Stack>
        </BottomSheet>
      </Stack>
    );
  },
};

export const BackdropBlurAndPersistent: Story = {
  render: function BackdropBlurAndPersistentRender() {
    const [open, setOpen] = useState(false);

    return (
      <Stack direction="vertical" gap="3" align="start">
        <Button
          emphasis="soft"
          tone="info"
          onPress={() => {
            setOpen(true);
          }}
        >
          Open Blurred Persistent Sheet
        </Button>
        <BottomSheet
          open={open}
          onOpenChange={setOpen}
          backdropBlur
          closeOnBackdrop={false}
          detents={[0.5]}
          title="Export Progress"
          description="Backdrop dismissal is disabled while preparing your bundle."
        >
          <Stack direction="vertical" gap="3">
            <Text>Your export archive is ready to download. Press Done to dismiss this sheet.</Text>
            <Button
              tone="brand"
              onPress={() => {
                setOpen(false);
              }}
            >
              Done
            </Button>
          </Stack>
        </BottomSheet>
      </Stack>
    );
  },
};

function LiquidGlassOnMeshDemo(): ReactElement {
  const scheme = useColorScheme();
  const [open, setOpen] = useState(false);

  return (
    <VolouxProvider config={{ preset: "liquid-glass" }}>
      <div
        style={{
          position: "relative",
          minHeight: 360,
          padding: 32,
          borderRadius: 20,
          overflow: "hidden",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundImage:
            scheme === "dark" ? ambientMeshBackground.dark : ambientMeshBackground.light,
        }}
      >
        <Surface emphasis="glass" padding="5" radius="lg" style={{ maxWidth: 360 }} tier="floating">
          <Stack align="start" direction="vertical" gap="3">
            <Text weight="semibold">Liquid Glass Bottom Sheet</Text>
            <Text muted variant="caption">
              Preview translucent refraction and specular rims over the ambient mesh canvas.
            </Text>
            <Button
              emphasis="glass"
              onPress={() => {
                setOpen(true);
              }}
            >
              Open Glass Bottom Sheet
            </Button>
          </Stack>
        </Surface>
        <BottomSheet
          backdropBlur
          description="Translucent refraction and specular rim over an ambient mesh canvas."
          detents={[0.55]}
          onOpenChange={setOpen}
          open={open}
          portalDisabled
          title="Liquid Glass Bottom Sheet"
        >
          <Stack direction="vertical" gap="3">
            <Text>
              BottomSheet inherits backdrop blur and specular surface elevation from the active
              liquid-glass preset.
            </Text>
            <Button
              onPress={() => {
                setOpen(false);
              }}
              tone="accent"
            >
              Dismiss
            </Button>
          </Stack>
        </BottomSheet>
      </div>
    </VolouxProvider>
  );
}

export const LiquidGlassOnMesh: Story = { render: () => <LiquidGlassOnMeshDemo /> };
