import { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { Button, CommandPalette, Icon, Stack, Surface, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";

const defaultItems: ComponentProps<typeof CommandPalette>["items"] = [
  {
    id: "new-project",
    label: "Create New Project",
    description: "Scaffold a repository with default CI/CD workflows",
    group: "Actions",
    keywords: ["init", "scaffold", "repo"],
    shortcut: "⌘N",
    icon: <Icon name="plus-lg" size={16} />,
  },
  {
    id: "deploy-prod",
    label: "Deploy to Production",
    description: "Promote the latest green build to production",
    group: "Actions",
    keywords: ["release", "ship", "publish"],
    shortcut: "⌘⇧D",
    icon: <Icon name="arrow-up" size={16} />,
  },
  {
    id: "switch-theme",
    label: "Switch Appearance",
    description: "Choose light, dark, or system color scheme",
    group: "Preferences",
    icon: <Icon name="eye" size={16} />,
    children: [
      { id: "theme-light", label: "Light Mode", description: "Bright daylight surface palette" },
      { id: "theme-dark", label: "Dark Mode", description: "Low-glare dark surface palette" },
      {
        id: "theme-system",
        label: "Follow System",
        description: "Match operating system preference",
      },
    ],
  },
  {
    id: "open-docs",
    label: "Open API Documentation",
    description: "Jump to REST and GraphQL schema reference",
    group: "Navigation",
    shortcut: "G D",
    icon: <Icon name="file-earmark" size={16} />,
  },
  {
    id: "delete-org",
    label: "Delete Organization",
    description: "Requires owner authorization",
    group: "Danger Zone",
    disabled: true,
    icon: <Icon name="trash3" size={16} />,
  },
];

const meta = {
  title: "Components/Navigation/CommandPalette",
  component: CommandPalette,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Keyboard-first command launcher with fuzzy search, grouped results, recent history, and nested command drill-down.",
      },
    },
  },
  argTypes: {
    items: { table: { disable: true } },
    open: {
      control: "boolean",
      description: "Controls whether the command palette dialog is visible.",
      table: { category: "State" },
    },
    placeholder: {
      control: "text",
      description: "Placeholder text shown inside the command search input.",
      table: { category: "Content" },
    },
    emptyMessage: {
      control: "text",
      description: "Fallback message displayed when no commands match the query.",
      table: { category: "Content" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible name for the command palette dialog.",
      table: { category: "Accessibility" },
    },
    portalDisabled: {
      control: "boolean",
      description: "Renders inline instead of portaling into document.body.",
      table: { category: "Behavior" },
    },
    onOpenChange: {
      action: "openChanged",
      description: "Called when the palette requests to open or close.",
      table: { category: "Events" },
    },
    onSelect: {
      action: "selected",
      description: "Called with the chosen command item when executed.",
      table: { category: "Events" },
    },
  },
  args: {
    open: false,
    items: defaultItems,
    recentIds: ["deploy-prod", "open-docs"],
    placeholder: "Type a command or search...",
    emptyMessage: "No matching commands found.",
    ariaLabel: "Workspace command palette",
    portalDisabled: false,
  },
} satisfies Meta<typeof CommandPalette>;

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
    const [lastSelected, setLastSelected] = useState("None");

    return (
      <Surface padding="5" tier="raised">
        <Stack gap="3">
          <Stack align="center" direction="horizontal" gap="3">
            <Button
              emphasis="solid"
              onPress={() => {
                setOpen(true);
              }}
              tone="brand"
            >
              Open Command Palette (⌘K)
            </Button>
            <Text size="sm">Last executed command: {lastSelected}</Text>
          </Stack>
          <CommandPalette
            {...args}
            onOpenChange={(nextOpen) => {
              setOpen(nextOpen);
              args.onOpenChange?.(nextOpen);
            }}
            onSelect={(item) => {
              setLastSelected(item.label);
              setOpen(false);
              args.onSelect?.(item);
            }}
            open={open}
          />
        </Stack>
      </Surface>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);
    const trigger = canvas.getByRole("button", { name: /Open Command Palette/i });
    await userEvent.click(trigger);

    const searchInput = await body.findByRole("combobox");
    await waitFor(async () => {
      await expect(searchInput).toBeVisible();
    });
    await userEvent.type(searchInput, "Deploy");
    await waitFor(
      async () => {
        await expect(body.getByRole("option", { name: /Deploy to Production/i })).toBeVisible();
      },
      { timeout: 2500 },
    );
    await userEvent.keyboard("{Escape}");
    await waitFor(async () => {
      await expect(body.queryByRole("combobox")).toBeNull();
    });
  },
};

export const NestedCommandsAndRecents: Story = {
  render: function NestedCommandsAndRecentsRender() {
    const [open, setOpen] = useState(false);
    const [recents, setRecents] = useState<readonly string[]>(["new-project"]);
    const [status, setStatus] = useState(
      "Open the palette and select Switch Appearance to drill down.",
    );

    return (
      <Surface padding="5" tier="raised">
        <Stack gap="3">
          <Button
            emphasis="outline"
            onPress={() => {
              setOpen(true);
            }}
          >
            Launch Nested Palette
          </Button>
          <Text size="sm">{status}</Text>
          <CommandPalette
            items={defaultItems}
            onOpenChange={setOpen}
            onSelect={(item) => {
              setStatus(`Executed "${item.label}" (${item.id}).`);
              setRecents((prev) => [item.id, ...prev.filter((id) => id !== item.id)].slice(0, 3));
              setOpen(false);
            }}
            open={open}
            placeholder="Search actions or drill into Switch Appearance..."
            recentIds={recents}
          />
        </Stack>
      </Surface>
    );
  },
};

export const EmptyStateSearch: Story = {
  render: function EmptyStateSearchRender() {
    const [open, setOpen] = useState(false);

    return (
      <Surface padding="5" tier="raised">
        <Stack gap="3">
          <Button
            emphasis="soft"
            onPress={() => {
              setOpen(true);
            }}
            tone="neutral"
          >
            Open Empty Palette
          </Button>
          <Text size="sm">Demonstrates custom emptyMessage when no commands are available.</Text>
          <CommandPalette
            emptyMessage="No commands are registered for this view."
            items={[]}
            onOpenChange={setOpen}
            open={open}
            placeholder="Filter commands..."
          />
        </Stack>
      </Surface>
    );
  },
};
