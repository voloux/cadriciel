import { useState } from "react";
import { fn } from "storybook/test";

import { ActionSheet, Button, Stack, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";

type ActionSheetActions = ComponentProps<typeof ActionSheet>["actions"];

const defaultActions: ActionSheetActions = [
  { id: "share", label: "Share Link" },
  { id: "duplicate", label: "Duplicate Item" },
  { id: "export", label: "Export Offline Copy", disabled: true },
  { id: "delete", label: "Delete Permanently", tone: "destructive" },
];

const meta = {
  title: "Components/Overlays/ActionSheet",
  component: ActionSheet,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Bottom-anchored action menu for presenting contextual and destructive choices with an explicit cancel action.",
      },
    },
  },
  argTypes: {
    open: {
      control: "boolean",
      description: "Controls whether the action sheet is visible.",
      table: { category: "State" },
    },
    title: {
      control: "text",
      description: "Optional heading summarizing the set of actions.",
      table: { category: "Content" },
    },
    message: {
      control: "text",
      description: "Supporting description displayed beneath the title.",
      table: { category: "Content" },
    },
    cancelLabel: {
      control: "text",
      description: "Text displayed on the dedicated cancel button.",
      table: { category: "Content" },
    },
    closeOnBackdropPress: {
      control: "boolean",
      description: "Allows dismissing the sheet by pressing the dimmed backdrop.",
      table: { category: "Behavior" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible name for the action sheet dialog.",
      table: { category: "Accessibility" },
    },
    onOpenChange: {
      action: "openChanged",
      description: "Called when the sheet requests to open or close.",
      table: { category: "Events" },
    },
    onCancel: {
      action: "cancelled",
      description: "Called when the cancel action is triggered.",
      table: { category: "Events" },
    },
  },
  args: {
    open: false,
    onOpenChange: fn(),
    title: "Attachment Options",
    message: "Choose an action for quarterly-report.pdf.",
    actions: defaultActions,
    cancelLabel: "Cancel",
    closeOnBackdropPress: true,
  },
} satisfies Meta<typeof ActionSheet>;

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
    const [lastAction, setLastAction] = useState("None");

    const wiredActions: ActionSheetActions = args.actions.map((action) => ({
      ...action,
      onPress: () => {
        setLastAction(action.label);
        setOpen(false);
        action.onPress?.();
      },
    }));

    return (
      <Stack direction="vertical" gap="3" align="start">
        <Stack direction="horizontal" gap="3" align="center">
          <Button
            tone="brand"
            onPress={() => {
              setOpen(true);
            }}
          >
            Open Action Sheet
          </Button>
          <Text variant="caption" muted>
            Last action: {lastAction}
          </Text>
        </Stack>
        <ActionSheet
          {...args}
          open={open}
          actions={wiredActions}
          onOpenChange={(nextOpen) => {
            setOpen(nextOpen);
            args.onOpenChange?.(nextOpen);
          }}
          onCancel={() => {
            setLastAction("Cancelled");
            setOpen(false);
            args.onCancel?.();
          }}
        />
      </Stack>
    );
  },
};

export const DestructiveConfirmation: Story = {
  render: function DestructiveConfirmationRender() {
    const [open, setOpen] = useState(false);
    const [status, setStatus] = useState("Signed in on 3 devices");

    const actions: ActionSheetActions = [
      {
        id: "sign-out-all",
        label: "Sign Out of All Devices",
        tone: "destructive",
        onPress: () => {
          setStatus("Signed out everywhere");
          setOpen(false);
        },
      },
    ];

    return (
      <Stack direction="horizontal" gap="3" align="center">
        <Button
          tone="danger"
          emphasis="soft"
          onPress={() => {
            setOpen(true);
          }}
        >
          Manage Sessions
        </Button>
        <Text variant="caption" muted>
          {status}
        </Text>
        <ActionSheet
          open={open}
          onOpenChange={setOpen}
          title="Sign Out Everywhere?"
          message="This revokes active mobile and desktop sessions immediately."
          actions={actions}
          cancelLabel="Stay Signed In"
          onCancel={() => {
            setOpen(false);
          }}
        />
      </Stack>
    );
  },
};

export const PersistentBackdrop: Story = {
  render: function PersistentBackdropRender() {
    const [open, setOpen] = useState(false);

    const actions: ActionSheetActions = [
      {
        id: "save-draft",
        label: "Save Draft",
        onPress: () => {
          setOpen(false);
        },
      },
      {
        id: "discard",
        label: "Discard Changes",
        tone: "destructive",
        onPress: () => {
          setOpen(false);
        },
      },
    ];

    return (
      <Stack direction="vertical" gap="3" align="start">
        <Button
          emphasis="outline"
          onPress={() => {
            setOpen(true);
          }}
        >
          Leave Editor
        </Button>
        <ActionSheet
          open={open}
          onOpenChange={setOpen}
          closeOnBackdropPress={false}
          title="Unsaved Changes"
          message="Backdrop dismissal is disabled. Choose an option or press Keep Editing."
          actions={actions}
          cancelLabel="Keep Editing"
          onCancel={() => {
            setOpen(false);
          }}
        />
      </Stack>
    );
  },
};
