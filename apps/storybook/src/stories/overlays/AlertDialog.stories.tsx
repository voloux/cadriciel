import { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { AlertDialog, Badge, Button, Stack, Text } from "@voloux/ui";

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
const showcaseTones = ["danger", "warning", "brand", "accent"] as const;
type ShowcaseTone = (typeof showcaseTones)[number];

const meta = {
  title: "Components/Overlays/AlertDialog",
  component: AlertDialog,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Interruptive confirmation dialog for irreversible or high-impact decisions with semantic tone emphasis.",
      },
    },
  },
  argTypes: {
    children: { table: { disable: true } },
    open: {
      control: "boolean",
      description: "Controls whether the alert dialog is visible.",
      table: { category: "State" },
    },
    title: {
      control: "text",
      description: "Primary question or warning headline.",
      table: { category: "Content" },
    },
    description: {
      control: "text",
      description: "Detailed explanation of the consequences of confirming.",
      table: { category: "Content" },
    },
    confirmLabel: {
      control: "text",
      description: "Label for the primary confirmation button.",
      table: { category: "Content" },
    },
    cancelLabel: {
      control: "text",
      description: "Label for the secondary cancel button.",
      table: { category: "Content" },
    },
    tone: {
      control: "select",
      options: tones,
      description: "Semantic color ramp applied to the confirmation button.",
      table: { category: "Appearance" },
    },
    portalDisabled: {
      control: "boolean",
      description: "Renders inline instead of portaling into document.body.",
      table: { category: "Behavior" },
    },
    onOpenChange: {
      action: "openChanged",
      description: "Called when the dialog requests to open or close.",
      table: { category: "Events" },
    },
    onConfirm: {
      action: "confirmed",
      description: "Called when the user activates the confirm button.",
      table: { category: "Events" },
    },
    onCancel: {
      action: "cancelled",
      description: "Called when the user cancels or dismisses the dialog.",
      table: { category: "Events" },
    },
  },
  args: {
    open: false,
    title: "Delete Project Archive?",
    description:
      "This permanently removes the archive and all associated build logs. This action cannot be undone.",
    confirmLabel: "Delete Archive",
    cancelLabel: "Keep Archive",
    tone: "danger",
    portalDisabled: false,
  },
} satisfies Meta<typeof AlertDialog>;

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
    const [status, setStatus] = useState("Waiting for action");

    return (
      <Stack direction="vertical" gap="3" align="start">
        <Stack direction="horizontal" gap="3" align="center">
          <Button
            tone="danger"
            onPress={() => {
              setOpen(true);
            }}
          >
            Delete Archive
          </Button>
          <Text variant="caption" muted>
            Status: {status}
          </Text>
        </Stack>
        <AlertDialog
          {...args}
          open={open}
          onOpenChange={(nextOpen) => {
            setOpen(nextOpen);
            args.onOpenChange?.(nextOpen);
          }}
          onConfirm={() => {
            setStatus("Confirmed deletion");
            setOpen(false);
            args.onConfirm?.();
          }}
          onCancel={() => {
            setStatus("Cancelled");
            setOpen(false);
            args.onCancel?.();
          }}
        />
      </Stack>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(canvas.getByRole("button", { name: "Delete Archive" }));

    const dialog = await body.findByRole("alertdialog");
    await waitFor(async () => {
      await expect(dialog).toBeVisible();
    });
    await userEvent.click(within(dialog).getByRole("button", { name: "Keep Archive" }));
    await waitFor(async () => {
      await expect(body.queryByRole("alertdialog")).toBeNull();
      await expect(canvas.getByText("Status: Cancelled")).toBeVisible();
    });
  },
};

export const Tones: Story = {
  render: function TonesRender() {
    const [activeTone, setActiveTone] = useState<ShowcaseTone | undefined>(undefined);

    const copyByTone: Record<
      ShowcaseTone,
      { title: string; description: string; confirmLabel: string }
    > = {
      danger: {
        title: "Revoke API Key?",
        description: "Any integrations authenticating with this key will fail immediately.",
        confirmLabel: "Revoke Key",
      },
      warning: {
        title: "Reset Staging Database?",
        description: "All test fixtures will be restored to the default seed snapshot.",
        confirmLabel: "Reset Database",
      },
      brand: {
        title: "Publish Release v2.4.0?",
        description: "This promotes the release candidate to all production regions.",
        confirmLabel: "Publish Release",
      },
      accent: {
        title: "Enable AI Design Copilot?",
        description: "Activates semantic token suggestions across all workspace projects.",
        confirmLabel: "Enable Copilot",
      },
    };

    const current = activeTone !== undefined ? copyByTone[activeTone] : copyByTone.danger;

    return (
      <Stack direction="horizontal" gap="2" wrap>
        {showcaseTones.map((tone) => (
          <Button
            key={tone}
            tone={tone}
            onPress={() => {
              setActiveTone(tone);
            }}
          >
            Open {tone} dialog
          </Button>
        ))}
        <AlertDialog
          open={activeTone !== undefined}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) {
              setActiveTone(undefined);
            }
          }}
          tone={activeTone ?? "danger"}
          title={current.title}
          description={current.description}
          confirmLabel={current.confirmLabel}
          cancelLabel="Cancel"
          onConfirm={() => {
            setActiveTone(undefined);
          }}
          onCancel={() => {
            setActiveTone(undefined);
          }}
        />
      </Stack>
    );
  },
};

export const WithCustomContent: Story = {
  render: function WithCustomContentRender() {
    const [open, setOpen] = useState(false);

    return (
      <Stack direction="vertical" gap="3" align="start">
        <Button
          tone="warning"
          emphasis="soft"
          onPress={() => {
            setOpen(true);
          }}
        >
          Deactivate Service Account
        </Button>
        <AlertDialog
          open={open}
          onOpenChange={setOpen}
          tone="warning"
          title="Deactivate Service Account?"
          description="The following scheduled pipelines depend on this account:"
          confirmLabel="Deactivate"
          cancelLabel="Cancel"
          onConfirm={() => {
            setOpen(false);
          }}
          onCancel={() => {
            setOpen(false);
          }}
        >
          <Stack direction="horizontal" gap="2" wrap>
            <Badge label="nightly-etl" tone="warning" emphasis="soft" />
            <Badge label="metrics-export" tone="warning" emphasis="soft" />
            <Badge label="billing-sync" tone="warning" emphasis="soft" />
          </Stack>
        </AlertDialog>
      </Stack>
    );
  },
};
