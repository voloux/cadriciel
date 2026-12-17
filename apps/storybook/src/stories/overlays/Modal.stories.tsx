import { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { Button, Modal, Stack, Surface, Text, VolouxProvider } from "@voloux/ui";
import { useColorScheme } from "@voloux/ui/surface";

import { ambientMeshBackground } from "../../constants/ambient_mesh_background.js";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactElement } from "react";

const sizes = ["sm", "md", "lg", "xl", "full"] as const;
type ModalSize = (typeof sizes)[number];

const meta = {
  title: "Components/Overlays/Modal",
  component: Modal,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Centered dialog overlay with focus trapping, size presets, nested depth scaling, and Liquid Glass refraction.",
      },
    },
  },
  argTypes: {
    children: { table: { disable: true } },
    footer: { table: { disable: true } },
    open: {
      control: "boolean",
      description: "Controls whether the modal dialog is open.",
      table: { category: "State" },
    },
    title: {
      control: "text",
      description: "Primary heading displayed in the modal header.",
      table: { category: "Content" },
    },
    description: {
      control: "text",
      description: "Supporting description rendered beneath the title.",
      table: { category: "Content" },
    },
    size: {
      control: "select",
      options: sizes,
      description: "Container width preset ranging from compact (sm) to full-screen.",
      table: { category: "Appearance" },
    },
    nestingDepth: {
      control: { type: "number", min: 0, max: 3, step: 1 },
      description: "Stacking depth for nested dialogs to adjust z-index and scale.",
      table: { category: "Behavior" },
    },
    closeOnBackdrop: {
      control: "boolean",
      description: "Allows closing the modal when clicking the dimmed backdrop.",
      table: { category: "Behavior" },
    },
    closeOnEscape: {
      control: "boolean",
      description: "Allows closing the modal with the Escape key.",
      table: { category: "Behavior" },
    },
    showCloseButton: {
      control: "boolean",
      description: "Displays the dismiss icon button in the header corner.",
      table: { category: "Appearance" },
    },
    portalDisabled: {
      control: "boolean",
      description: "Renders inline instead of portaling into document.body.",
      table: { category: "Behavior" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible name used when no visible title is supplied.",
      table: { category: "Accessibility" },
    },
    onOpenChange: {
      action: "openChanged",
      description: "Called when the modal requests to open or close.",
      table: { category: "Events" },
    },
  },
  args: {
    open: false,
    title: "Edit Workspace Settings",
    description: "Update workspace metadata and visibility preferences.",
    size: "md",
    nestingDepth: 0,
    closeOnBackdrop: true,
    closeOnEscape: true,
    showCloseButton: true,
    portalDisabled: false,
  },
} satisfies Meta<typeof Modal>;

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
          Open Modal
        </Button>
        <Modal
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
                Save Changes
              </Button>
            </Stack>
          }
        >
          <Text>
            Configure how team members discover and join this workspace. Changes apply immediately
            for all active sessions.
          </Text>
        </Modal>
      </Stack>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(canvas.getByRole("button", { name: "Open Modal" }));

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

export const Sizes: Story = {
  render: function SizesRender() {
    const [activeSize, setActiveSize] = useState<ModalSize | undefined>(undefined);

    return (
      <Stack direction="horizontal" gap="2" wrap>
        {sizes.map((size) => (
          <Button
            key={size}
            emphasis="outline"
            onPress={() => {
              setActiveSize(size);
            }}
          >
            Size: {size}
          </Button>
        ))}
        <Modal
          open={activeSize !== undefined}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) {
              setActiveSize(undefined);
            }
          }}
          size={activeSize ?? "md"}
          title={`Modal (${activeSize ?? "md"})`}
          description="Previewing container width and vertical spacing for this size preset."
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
            Larger presets accommodate multi-column forms, detailed previews, and structured
            workflows without cramping content.
          </Text>
        </Modal>
      </Stack>
    );
  },
};

export const NestedModals: Story = {
  render: function NestedModalsRender() {
    const [primaryOpen, setPrimaryOpen] = useState(false);
    const [secondaryOpen, setSecondaryOpen] = useState(false);

    return (
      <Stack direction="vertical" gap="3" align="start">
        <Button
          tone="brand"
          onPress={() => {
            setPrimaryOpen(true);
          }}
        >
          Open Parent Modal
        </Button>
        <Modal
          open={primaryOpen}
          onOpenChange={setPrimaryOpen}
          title="Deployment Pipeline"
          description="Review build artifacts before triggering a release."
          footer={
            <Stack direction="horizontal" gap="2" justify="end">
              <Button
                emphasis="outline"
                onPress={() => {
                  setSecondaryOpen(true);
                }}
              >
                Inspect Environment
              </Button>
              <Button
                tone="brand"
                onPress={() => {
                  setPrimaryOpen(false);
                }}
              >
                Done
              </Button>
            </Stack>
          }
        >
          <Text>
            Artifact checksum verified. Open the nested dialog to inspect target cluster variables.
          </Text>
        </Modal>
        <Modal
          open={secondaryOpen}
          onOpenChange={setSecondaryOpen}
          nestingDepth={1}
          size="sm"
          title="Cluster Environment"
          description="Production us-east-1 variables."
          footer={
            <Button
              tone="brand"
              onPress={() => {
                setSecondaryOpen(false);
              }}
            >
              Back to Pipeline
            </Button>
          }
        >
          <Text variant="caption" muted>
            REGION=us-east-1 · REPLICAS=4 · CANARY=enabled
          </Text>
        </Modal>
      </Stack>
    );
  },
};

export const PersistentModal: Story = {
  render: function PersistentModalRender() {
    const [open, setOpen] = useState(false);

    return (
      <Stack direction="vertical" gap="3" align="start">
        <Button
          emphasis="soft"
          tone="warning"
          onPress={() => {
            setOpen(true);
          }}
        >
          Open Required Acknowledgment
        </Button>
        <Modal
          open={open}
          onOpenChange={setOpen}
          closeOnBackdrop={false}
          closeOnEscape={false}
          showCloseButton={false}
          size="sm"
          title="Terms Updated"
          description="You must acknowledge the updated data retention policy before continuing."
          footer={
            <Button
              tone="brand"
              onPress={() => {
                setOpen(false);
              }}
            >
              I Acknowledge
            </Button>
          }
        >
          <Text>
            Backdrop clicks and the Escape key are disabled until an explicit choice is made.
          </Text>
        </Modal>
      </Stack>
    );
  },
};

function LiquidGlassOnMeshDemo(): ReactElement {
  const scheme = useColorScheme();
  const isDark = scheme === "dark";
  const [open, setOpen] = useState(false);

  return (
    <VolouxProvider config={{ preset: "liquid-glass" }}>
      <div
        style={{
          position: "relative",
          minHeight: 360,
          padding: 32,
          borderRadius: 20,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundImage: isDark ? ambientMeshBackground.dark : ambientMeshBackground.light,
        }}
      >
        <Surface emphasis="glass" padding="5" radius="lg" style={{ maxWidth: 360 }} tier="floating">
          <Stack align="start" direction="vertical" gap="3">
            <Text weight="semibold">Liquid Glass Modal</Text>
            <Text muted variant="caption">
              Preview translucent refraction, fresnel rims, and contrast-guarded ink over the
              ambient mesh canvas.
            </Text>
            <Button
              emphasis="glass"
              onPress={() => {
                setOpen(true);
              }}
            >
              Open Glass Modal
            </Button>
          </Stack>
        </Surface>
        <Modal
          open={open}
          onOpenChange={setOpen}
          portalDisabled
          title="Liquid Glass Dialog"
          description="Translucent refraction and specular border over an ambient mesh canvas."
          footer={
            <Button
              tone="brand"
              onPress={() => {
                setOpen(false);
              }}
            >
              Close
            </Button>
          }
        >
          <Text>
            Voloux overlays inherit backdrop blur, fresnel rims, and contrast-guarded ink from the
            active liquid-glass preset.
          </Text>
        </Modal>
      </div>
    </VolouxProvider>
  );
}

export const LiquidGlassOnMesh: Story = { render: () => <LiquidGlassOnMeshDemo /> };
