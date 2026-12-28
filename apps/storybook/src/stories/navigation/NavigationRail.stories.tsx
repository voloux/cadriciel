import { useState } from "react";
import { fn } from "storybook/test";

import { Badge, Button, Icon, NavigationRail, Stack, Surface, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";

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

const railItems: ComponentProps<typeof NavigationRail>["items"] = [
  { id: "dashboard", label: "Dashboard", icon: <Icon name="grid" size={18} /> },
  { id: "projects", label: "Projects", icon: <Icon name="folder" size={18} />, badge: 4 },
  { id: "messages", label: "Messages", icon: <Icon name="chat-dots" size={18} />, badge: 18 },
  { id: "analytics", label: "Analytics", icon: <Icon name="bar-chart" size={18} /> },
  { id: "billing", label: "Billing", icon: <Icon name="gear" size={18} />, disabled: true },
];

const meta = {
  title: "Components/Navigation/NavigationRail",
  component: NavigationRail,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Compact vertical navigation rail that expands into a labeled drawer with optional header and footer slots.",
      },
    },
  },
  argTypes: {
    items: { table: { disable: true } },
    headerSlot: { table: { disable: true } },
    footerSlot: { table: { disable: true } },
    activeId: {
      control: "select",
      options: ["dashboard", "projects", "messages", "analytics", "billing"],
      description: "Identifier of the currently active rail destination.",
      table: { category: "State" },
    },
    expanded: {
      control: "boolean",
      description: "Expands the rail to reveal full text labels alongside icons.",
      table: { category: "Appearance" },
    },
    tone: {
      control: "select",
      options: tones,
      description: "Semantic color ramp applied to active indicators and badges.",
      table: { category: "Appearance" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible landmark label for the rail navigation.",
      table: { category: "Accessibility" },
    },
    onSelect: {
      action: "selected",
      description: "Called with the destination ID when a rail item is activated.",
      table: { category: "Events" },
    },
  },
  args: {
    items: railItems,
    activeId: "dashboard",
    expanded: false,
    tone: "brand",
    ariaLabel: "Workspace navigation rail",
    onSelect: fn(),
  },
} satisfies Meta<typeof NavigationRail>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: function PlaygroundRender(args) {
    const [activeOverride, setActiveOverride] = useState<{
      readonly base: string;
      readonly value: string;
    }>({ base: args.activeId, value: args.activeId });
    const activeId = activeOverride.base === args.activeId ? activeOverride.value : args.activeId;
    const setActiveId = (nextId: string): void => {
      setActiveOverride({ base: args.activeId, value: nextId });
    };

    return (
      <Surface
        padding={0}
        style={{ display: "flex", minHeight: 380, overflow: "hidden" }}
        tier="raised"
      >
        <NavigationRail
          {...args}
          activeId={activeId}
          onSelect={(id) => {
            setActiveId(id);
            args.onSelect(id);
          }}
        />
        <Stack gap="2" style={{ padding: 20, flex: 1 }}>
          <Text size="md" weight="semibold">
            Selected section: {activeId}
          </Text>
          <Text size="sm">
            Toggle expanded or switch tones in Controls to inspect compact and expanded rail modes.
          </Text>
        </Stack>
      </Surface>
    );
  },
};

export const ExpandableWithHeaderAndFooter: Story = {
  render: function ExpandableWithHeaderAndFooterRender() {
    const [activeId, setActiveId] = useState("projects");
    const [expanded, setExpanded] = useState(true);

    return (
      <Surface
        padding={0}
        style={{ display: "flex", minHeight: 420, overflow: "hidden" }}
        tier="raised"
      >
        <NavigationRail
          activeId={activeId}
          expanded={expanded}
          footerSlot={
            <Button
              emphasis="ghost"
              onPress={() => {
                setExpanded((prev) => !prev);
              }}
              size="sm"
            >
              {expanded ? "Collapse" : ">>"}
            </Button>
          }
          headerSlot={
            <Badge emphasis="soft" tone="brand">
              {expanded ? "Voloux Studio" : "VX"}
            </Badge>
          }
          items={railItems}
          onSelect={setActiveId}
        />
        <Stack gap="3" style={{ padding: 20, flex: 1 }}>
          <Text size="md" weight="semibold">
            {expanded ? "Expanded Rail" : "Compact Rail"} — {activeId}
          </Text>
          <Text size="sm">
            Use the footer toggle button to switch between compact icon-rail and expanded drawer
            width.
          </Text>
        </Stack>
      </Surface>
    );
  },
};

export const SemanticTones: Story = {
  render: () => (
    <Stack direction="horizontal" gap="4" wrap>
      {(["brand", "secondary", "accent", "success", "info"] as const).map((tone) => (
        <Surface
          key={tone}
          padding={0}
          style={{ minHeight: 300, overflow: "hidden" }}
          tier="raised"
        >
          <NavigationRail
            activeId="projects"
            items={railItems.slice(0, 4)}
            onSelect={() => undefined}
            tone={tone}
          />
        </Surface>
      ))}
    </Stack>
  ),
};
