import { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { Button, Drawer, Stack, Surface, Text, VolouxProvider } from "@voloux/ui";
import { useColorScheme } from "@voloux/ui/surface";

import { ambientMeshBackground } from "../../constants/ambient_mesh_background.js";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactElement } from "react";

const sides = ["start", "end", "top", "bottom"] as const;
const sizes = ["sm", "md", "lg", "full"] as const;

type DrawerSide = (typeof sides)[number];
type DrawerSize = (typeof sizes)[number];

const meta = {
  title: "Components/Overlays/Drawer",
  component: Drawer,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Slide-over panel anchored to any logical viewport edge (start, end, top, bottom) with RTL mirroring and focus management.",
      },
    },
  },
  argTypes: {
    children: { table: { disable: true } },
    footer: { table: { disable: true } },
    open: {
      control: "boolean",
      description: "Controls whether the drawer panel is open.",
      table: { category: "State" },
    },
    side: {
      control: "select",
      options: sides,
      description: "Logical viewport edge from which the drawer slides in.",
      table: { category: "Appearance" },
    },
    size: {
      control: "select",
      options: sizes,
      description: "Width or height preset for the drawer panel.",
      table: { category: "Appearance" },
    },
    title: {
      control: "text",
      description: "Header title rendered at the top of the drawer.",
      table: { category: "Content" },
    },
    description: {
      control: "text",
      description: "Supporting subtitle displayed under the header title.",
      table: { category: "Content" },
    },
    closeOnBackdrop: {
      control: "boolean",
      description: "Allows closing the drawer by pressing outside on the backdrop.",
      table: { category: "Behavior" },
    },
    closeOnEscape: {
      control: "boolean",
      description: "Allows closing the drawer with the Escape key.",
      table: { category: "Behavior" },
    },
    showCloseButton: {
      control: "boolean",
      description: "Displays the top-corner close icon button.",
      table: { category: "Appearance" },
    },
    dir: {
      control: "radio",
      options: ["ltr", "rtl"],
      description: "Reading direction used to resolve logical start/end edges.",
      table: { category: "Appearance" },
    },
    portalDisabled: {
      control: "boolean",
      description: "Renders inline instead of portaling into document.body.",
      table: { category: "Behavior" },
    },
    onOpenChange: {
      action: "openChanged",
      description: "Called when the drawer requests to open or close.",
      table: { category: "Events" },
    },
  },
  args: {
    open: false,
    side: "end",
    size: "md",
    title: "Inspector Panel",
    description: "View and modify properties for the selected node.",
    closeOnBackdrop: true,
    closeOnEscape: true,
    showCloseButton: true,
    dir: "ltr",
    portalDisabled: false,
  },
} satisfies Meta<typeof Drawer>;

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
          Open Drawer
        </Button>
        <Drawer
          {...args}
          open={open}
          onOpenChange={(nextOpen) => {
            setOpen(nextOpen);
            args.onOpenChange?.(nextOpen);
          }}
          footer={
            <Stack direction="horizontal" gap="2" justify="end">
              <Button
                emphasis="ghost"
                onPress={() => {
                  setOpen(false);
                }}
              >
                Cancel
              </Button>
              <Button
                tone="brand"
                onPress={() => {
                  setOpen(false);
                }}
              >
                Apply
              </Button>
            </Stack>
          }
        >
          <Text>
            Drawers slide in from any logical viewport edge while preserving context on the main
            canvas.
          </Text>
        </Drawer>
      </Stack>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(canvas.getByRole("button", { name: "Open Drawer" }));

    const dialog = await body.findByRole("dialog");
    await waitFor(async () => {
      await expect(dialog).toBeVisible();
    });
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(async () => {
      await expect(body.queryByRole("dialog")).toBeNull();
    });
  },
};

export const Sides: Story = {
  render: function SidesRender() {
    const [activeSide, setActiveSide] = useState<DrawerSide | undefined>(undefined);

    return (
      <Stack direction="horizontal" gap="2" wrap>
        {sides.map((side) => (
          <Button
            key={side}
            emphasis="outline"
            onPress={() => {
              setActiveSide(side);
            }}
          >
            Side: {side}
          </Button>
        ))}
        <Drawer
          open={activeSide !== undefined}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) {
              setActiveSide(undefined);
            }
          }}
          side={activeSide ?? "end"}
          title={`Drawer (${activeSide ?? "end"})`}
          description="Anchored to the selected logical edge."
          footer={
            <Button
              tone="brand"
              onPress={() => {
                setActiveSide(undefined);
              }}
            >
              Close
            </Button>
          }
        >
          <Text>Logical sides automatically adapt to document reading direction.</Text>
        </Drawer>
      </Stack>
    );
  },
};

export const Sizes: Story = {
  render: function SizesRender() {
    const [activeSize, setActiveSize] = useState<DrawerSize | undefined>(undefined);

    return (
      <Stack direction="horizontal" gap="2" wrap>
        {sizes.map((size) => (
          <Button
            key={size}
            emphasis="soft"
            onPress={() => {
              setActiveSize(size);
            }}
          >
            Size: {size}
          </Button>
        ))}
        <Drawer
          open={activeSize !== undefined}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) {
              setActiveSize(undefined);
            }
          }}
          size={activeSize ?? "md"}
          title={`Drawer Size: ${activeSize ?? "md"}`}
          description="Demonstrating width and height scaling across presets."
          footer={
            <Button
              tone="brand"
              onPress={() => {
                setActiveSize(undefined);
              }}
            >
              Close
            </Button>
          }
        >
          <Text>
            Choose a compact panel for quick filters or a wide panel for multi-step forms.
          </Text>
        </Drawer>
      </Stack>
    );
  },
};

export const RtlDirection: Story = {
  name: "RTL Direction",
  render: function RtlDirectionRender() {
    const [open, setOpen] = useState(false);

    return (
      <Stack direction="vertical" gap="3" align="start">
        <Button
          emphasis="outline"
          onPress={() => {
            setOpen(true);
          }}
        >
          Open RTL Start Drawer
        </Button>
        <Drawer
          open={open}
          onOpenChange={setOpen}
          dir="rtl"
          side="start"
          size="sm"
          title="لوحة التنقل"
          description="Logical start edge maps to the right edge in RTL layouts."
          footer={
            <Button
              tone="brand"
              onPress={() => {
                setOpen(false);
              }}
            >
              إغلاق
            </Button>
          }
        >
          <Text>Navigation links and controls mirror automatically under dir=&quot;rtl&quot;.</Text>
        </Drawer>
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
            <Text weight="semibold">Liquid Glass Drawer</Text>
            <Text muted variant="caption">
              Preview frosted backdrop refraction and specular rims over the ambient mesh canvas.
            </Text>
            <Button
              emphasis="glass"
              onPress={() => {
                setOpen(true);
              }}
            >
              Open Glass Drawer
            </Button>
          </Stack>
        </Surface>
        <Drawer
          description="Translucent slide-over panel with specular border over an ambient mesh."
          footer={
            <Button
              onPress={() => {
                setOpen(false);
              }}
              tone="accent"
            >
              Done
            </Button>
          }
          onOpenChange={setOpen}
          open={open}
          portalDisabled
          side="end"
          size="sm"
          title="Liquid Glass Inspector"
        >
          <Text>
            Drawers inherit frosted backdrop refraction and contrast-guarded typography in the
            liquid-glass preset.
          </Text>
        </Drawer>
      </div>
    </VolouxProvider>
  );
}

export const LiquidGlassOnMesh: Story = { render: () => <LiquidGlassOnMeshDemo /> };
