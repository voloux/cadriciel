import { useState } from "react";

import { StructuralIcon } from "@voloux/primitives";
import { Badge, Sidebar, Stack, Surface, Text } from "@voloux/ui";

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

const defaultSections: ComponentProps<typeof Sidebar>["sections"] = [
  {
    id: "workspace",
    title: "Workspace",
    collapsible: true,
    defaultOpen: true,
    items: [
      { id: "overview", label: "Overview", icon: <StructuralIcon name="grip" size={16} /> },
      {
        id: "deployments",
        label: "Deployments",
        icon: <StructuralIcon name="arrow-up" size={16} />,
        badge: 3,
      },
      {
        id: "services",
        label: "Services",
        icon: <StructuralIcon name="star" size={16} />,
        defaultOpen: true,
        children: [
          { id: "api-gateway", label: "API Gateway" },
          { id: "worker-queue", label: "Worker Queue", badge: "Beta" },
          { id: "edge-cache", label: "Edge Cache", disabled: true },
        ],
      },
    ],
  },
  {
    id: "administration",
    title: "Administration",
    collapsible: true,
    defaultOpen: true,
    items: [
      {
        id: "members",
        label: "Team Members",
        icon: <StructuralIcon name="info" size={16} />,
        badge: 12,
      },
      { id: "audit-log", label: "Audit Log", icon: <StructuralIcon name="file" size={16} /> },
      {
        id: "billing",
        label: "Billing & Plans",
        icon: <StructuralIcon name="more-horizontal" size={16} />,
      },
    ],
  },
];

const meta = {
  title: "Components/Navigation/Sidebar",
  component: Sidebar,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Collapsible workspace navigation sidebar supporting grouped sections, nested tree items, badges, and rail collapse.",
      },
    },
  },
  argTypes: {
    sections: { table: { disable: true } },
    header: { table: { disable: true } },
    footer: { table: { disable: true } },
    activeId: {
      control: "select",
      options: [
        "overview",
        "deployments",
        "api-gateway",
        "worker-queue",
        "members",
        "audit-log",
        "billing",
      ],
      description: "Identifier of the currently active navigation item.",
      table: { category: "State" },
    },
    collapsed: {
      control: "boolean",
      description: "Collapses the sidebar into a compact icon rail.",
      table: { category: "State" },
    },
    width: {
      control: { type: "number", min: 180, max: 360, step: 10 },
      description: "Width in pixels when expanded.",
      table: { category: "Appearance" },
    },
    collapsedWidth: {
      control: { type: "number", min: 52, max: 96, step: 4 },
      description: "Width in pixels when collapsed to icon rail mode.",
      table: { category: "Appearance" },
    },
    showCollapseToggle: {
      control: "boolean",
      description: "Displays the built-in collapse/expand toggle button.",
      table: { category: "Behavior" },
    },
    collapseLabel: {
      control: "text",
      description: "Accessible label for the toggle when expanded.",
      table: { category: "Accessibility" },
    },
    expandLabel: {
      control: "text",
      description: "Accessible label for the toggle when collapsed.",
      table: { category: "Accessibility" },
    },
    tone: {
      control: "select",
      options: tones,
      description: "Semantic color ramp applied to active item highlights.",
      table: { category: "Appearance" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible landmark label for the sidebar navigation.",
      table: { category: "Accessibility" },
    },
    onSelect: {
      action: "selected",
      description: "Called with the item ID when a sidebar link is activated.",
      table: { category: "Events" },
    },
    onCollapsedChange: {
      action: "collapsedChanged",
      description: "Called when the collapse toggle switches state.",
      table: { category: "Events" },
    },
  },
  args: {
    sections: defaultSections,
    activeId: "overview",
    width: 260,
    collapsedWidth: 64,
    showCollapseToggle: true,
    collapseLabel: "Collapse sidebar",
    expandLabel: "Expand sidebar",
    tone: "brand",
    ariaLabel: "Main workspace sidebar",
  },
} satisfies Meta<typeof Sidebar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: function PlaygroundRender(args) {
    const baseActiveId = args.activeId ?? "overview";
    const [activeOverride, setActiveOverride] = useState<{
      readonly base: string;
      readonly value: string;
    }>({ base: baseActiveId, value: baseActiveId });
    const activeId = activeOverride.base === baseActiveId ? activeOverride.value : baseActiveId;
    const setActiveId = (nextId: string): void => {
      setActiveOverride({ base: baseActiveId, value: nextId });
    };

    return (
      <Surface padding={0} style={{ display: "flex", minHeight: 440 }} tier="raised">
        <Sidebar
          {...args}
          activeId={activeId}
          header={
            <Stack align="center" direction="horizontal" gap="2">
              <Text size="sm" weight="semibold">
                Voloux Cloud
              </Text>
              <Badge emphasis="soft" tone="brand">
                Pro
              </Badge>
            </Stack>
          }
          onSelect={(id) => {
            setActiveId(id);
            args.onSelect?.(id);
          }}
        />
        <Stack gap="2" style={{ padding: 20, flex: 1 }}>
          <Text size="md" weight="semibold">
            Active route: {activeId}
          </Text>
          <Text size="sm">
            Expand nested items, collapse sections, or click the sidebar toggle to switch to icon
            rail mode.
          </Text>
        </Stack>
      </Surface>
    );
  },
};

export const ControlledCollapseState: Story = {
  render: function ControlledCollapseStateRender() {
    const [activeId, setActiveId] = useState("api-gateway");
    const [collapsed, setCollapsed] = useState(true);

    return (
      <Surface padding={0} style={{ display: "flex", minHeight: 420 }} tier="raised">
        <Sidebar
          activeId={activeId}
          ariaLabel="Collapsible workspace sidebar"
          collapsed={collapsed}
          footer={<Text size="xs">{collapsed ? "v2" : "v2.4.0 — Connected"}</Text>}
          onCollapsedChange={setCollapsed}
          onSelect={setActiveId}
          sections={defaultSections}
          showCollapseToggle
        />
        <Stack gap="2" style={{ padding: 20, flex: 1 }}>
          <Text size="md" weight="semibold">
            Sidebar is {collapsed ? "collapsed" : "expanded"}
          </Text>
          <Text size="sm">Active item: {activeId}</Text>
        </Stack>
      </Surface>
    );
  },
};

export const FlatSectionsAndToneVariants: Story = {
  render: () => {
    const compactSections: ComponentProps<typeof Sidebar>["sections"] = [
      {
        id: "primary",
        items: [
          { id: "inbox", label: "Inbox", icon: <StructuralIcon name="send" size={16} />, badge: 9 },
          { id: "starred", label: "Starred", icon: <StructuralIcon name="star" size={16} /> },
          { id: "archive", label: "Archive", icon: <StructuralIcon name="copy" size={16} /> },
        ],
      },
    ];

    return (
      <Stack direction="horizontal" gap="4" wrap>
        {(["neutral", "brand", "accent", "success"] as const).map((tone) => (
          <Surface key={tone} padding={0} style={{ minHeight: 240 }} tier="raised">
            <Sidebar
              activeId="inbox"
              ariaLabel={`${tone} tone sidebar`}
              sections={compactSections}
              showCollapseToggle={false}
              tone={tone}
              width={210}
            />
          </Surface>
        ))}
      </Stack>
    );
  },
};
