import { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { Button, Stack, Text, Toast, VolouxProvider } from "@voloux/ui";
import { useColorScheme } from "@voloux/ui/surface";

import { ambientMeshBackground } from "../../constants/ambient-mesh-background.js";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps, ReactElement } from "react";

type ToastEntry = NonNullable<ComponentProps<typeof Toast>["items"]>[number];

const toastTones = [
  "neutral",
  "brand",
  "secondary",
  "accent",
  "info",
  "success",
  "warning",
  "danger",
  "loading",
] as const;
const toastPositions = [
  "top-start",
  "top-center",
  "top-end",
  "bottom-start",
  "bottom-center",
  "bottom-end",
] as const;

const inlineStyle = { position: "relative", top: 0, right: 0, bottom: 0, left: 0 } as const;

const meta = {
  title: "Components/Feedback/Toast",
  component: Toast,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Transient notification region supporting stacked queues, semantic tones, undo actions, swipe/button dismissal, and auto-dismiss timers.",
      },
    },
  },
  argTypes: {
    title: {
      control: "text",
      description: "Primary headline for single-toast usage.",
      table: { category: "Content" },
    },
    description: {
      control: "text",
      description: "Supporting notification body text.",
      table: { category: "Content" },
    },
    tone: {
      control: "select",
      options: toastTones,
      description: "Semantic tone or loading state applied to the notification.",
      table: { category: "Appearance" },
    },
    position: {
      control: "select",
      options: toastPositions,
      description: "Viewport corner or edge where the toast stack anchors.",
      table: { category: "Appearance" },
    },
    maxVisible: {
      control: { type: "number", min: 1, max: 6 },
      description: "Maximum number of queued toasts rendered simultaneously.",
      table: { category: "Behavior" },
    },
    defaultDurationMs: {
      control: { type: "number", min: 1000, max: 15_000, step: 500 },
      description: "Default auto-dismiss duration in milliseconds.",
      table: { category: "Behavior" },
    },
    actionLabel: {
      control: "text",
      description: "Optional inline action button label (e.g. Undo).",
      table: { category: "Content" },
    },
    dismissible: {
      control: "boolean",
      description: "Enables manual button and swipe dismissal.",
      table: { category: "Behavior" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible landmark label for the notifications region.",
      table: { category: "Accessibility" },
    },
    onAction: {
      action: "action",
      description: "Called with the toast ID when the inline action button is pressed.",
      table: { category: "Events" },
    },
    onDismiss: {
      action: "dismissed",
      description: "Called with the toast ID when a toast is dismissed.",
      table: { category: "Events" },
    },
    style: { table: { disable: true } },
  },
  args: {
    title: "Changes saved",
    description: "Your workspace preferences have been updated.",
    tone: "success",
    position: "bottom-end",
    maxVisible: 3,
    defaultDurationMs: 4500,
    actionLabel: "Undo",
    dismissible: true,
    style: inlineStyle,
  },
} satisfies Meta<typeof Toast>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const DismissAndUndoFlow: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const region = canvas.getByRole("region");
    await waitFor(async () => {
      await expect(region).toBeVisible();
      await expect(canvas.getByText("Changes saved")).toBeVisible();
    });

    const dismissButton = canvas.getByRole("button", { name: "Dismiss Changes saved" });
    await userEvent.click(dismissButton);
    await waitFor(async () => {
      await expect(canvas.queryByText("Changes saved")).toBeNull();
    });
  },
};

export const AllTones: Story = {
  render: () => (
    <Stack gap="3">
      {toastTones.map((tone) => (
        <Toast
          description={`Notification rendered with the ${tone} semantic tone.`}
          dismissible
          key={tone}
          style={inlineStyle}
          title={`${tone.charAt(0).toUpperCase()}${tone.slice(1)} notification`}
          tone={tone}
        />
      ))}
    </Stack>
  ),
};

export const StackedQueue: Story = {
  render: () => {
    const items: readonly ToastEntry[] = [
      {
        id: "deploy",
        title: "Deployment complete",
        description: "Release v2.14.0 is now live in production.",
        tone: "success",
        actionLabel: "View logs",
      },
      {
        id: "sync",
        title: "Syncing analytics",
        description: "Aggregating metrics across 12 regions.",
        tone: "loading",
        dismissible: false,
      },
      {
        id: "quota",
        title: "API quota at 85%",
        description: "Consider upgrading your plan before the billing cycle ends.",
        tone: "warning",
        actionLabel: "Manage plan",
      },
    ];

    return <Toast items={items} maxVisible={3} style={inlineStyle} />;
  },
};

function InteractiveToastDemo() {
  const [entries, setEntries] = useState<readonly ToastEntry[]>([]);
  const [counter, setCounter] = useState(1);
  const [lastAction, setLastAction] = useState<string>("None");

  const enqueue = (tone: (typeof toastTones)[number], title: string, description: string): void => {
    const id = `toast-${counter}`;
    setCounter((prev) => prev + 1);
    setEntries((prev) => [{ id, title, description, tone, actionLabel: "Undo" }, ...prev]);
  };

  const handleDismiss = (id: string): void => {
    setEntries((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <Stack gap="4">
      <Stack direction="horizontal" gap="2" wrap>
        <Button
          emphasis="soft"
          onPress={() => {
            enqueue("success", "Saved", "Document changes were persisted.");
          }}
          size="sm"
          tone="success"
        >
          Add Success
        </Button>
        <Button
          emphasis="soft"
          onPress={() => {
            enqueue("info", "New comment", "Alex mentioned you in Design Review.");
          }}
          size="sm"
          tone="info"
        >
          Add Info
        </Button>
        <Button
          emphasis="soft"
          onPress={() => {
            enqueue("warning", "Connection unstable", "Retrying sync in 5 seconds.");
          }}
          size="sm"
          tone="warning"
        >
          Add Warning
        </Button>
        <Button
          emphasis="soft"
          onPress={() => {
            enqueue("danger", "Upload failed", "File exceeds the 25 MB limit.");
          }}
          size="sm"
          tone="danger"
        >
          Add Danger
        </Button>
        <Button
          emphasis="outline"
          onPress={() => {
            setEntries([]);
          }}
          size="sm"
          tone="neutral"
        >
          Clear All ({entries.length})
        </Button>
      </Stack>

      <Text size="sm">Last action: {lastAction}</Text>

      <Toast
        items={entries}
        maxVisible={3}
        onAction={(id) => {
          setLastAction(`Action triggered on ${id}`);
        }}
        onDismiss={handleDismiss}
        style={inlineStyle}
      />
    </Stack>
  );
}

export const InteractiveQueue: Story = { render: () => <InteractiveToastDemo /> };

function LiquidGlassOnMeshDemo(): ReactElement {
  const scheme = useColorScheme();

  return (
    <VolouxProvider config={{ preset: "liquid-glass" }}>
      <div
        style={{
          padding: 32,
          borderRadius: 20,
          backgroundImage:
            scheme === "dark" ? ambientMeshBackground.dark : ambientMeshBackground.light,
        }}
      >
        <Toast
          items={[
            {
              id: "glass-accent",
              title: "Theme preset updated",
              description: "Liquid Glass refraction is active over the ambient mesh.",
              tone: "accent",
              actionLabel: "Undo",
            },
            {
              id: "glass-success",
              title: "Tokens synchronized",
              description: "Published 8 semantic ramps to design system consumers.",
              tone: "success",
            },
          ]}
          maxVisible={2}
          portalDisabled
          style={inlineStyle}
        />
      </div>
    </VolouxProvider>
  );
}

export const LiquidGlassOnMesh: Story = { render: () => <LiquidGlassOnMeshDemo /> };
