import { useState } from "react";

import { Stack, Surface, TableOfContents, Text } from "@voloux/ui";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";

const defaultItems: ComponentProps<typeof TableOfContents>["items"] = [
  { id: "introduction", label: "Introduction", depth: 2, href: "#introduction" },
  { id: "installation", label: "Installation", depth: 2, href: "#installation" },
  { id: "pnpm-setup", label: "Using pnpm", depth: 3, href: "#pnpm-setup" },
  { id: "peer-deps", label: "Peer Dependencies", depth: 3, href: "#peer-deps" },
  { id: "configuration", label: "Configuration", depth: 2, href: "#configuration" },
  { id: "theme-tokens", label: "Theme Tokens", depth: 3, href: "#theme-tokens" },
  { id: "dark-mode", label: "Dark Mode Overrides", depth: 4, href: "#dark-mode" },
  { id: "accessibility", label: "Accessibility", depth: 2, href: "#accessibility" },
];

const meta = {
  title: "Components/Navigation/TableOfContents",
  component: TableOfContents,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Document outline navigation with active heading tracking, nested heading indentation, and compact collapsible disclosure mode.",
      },
    },
  },
  argTypes: {
    activeId: {
      control: "select",
      options: defaultItems.map((item) => item.id),
      description: "Identifier of the heading currently highlighted as active.",
      table: { category: "State" },
    },
    title: {
      control: "text",
      description: "Heading text displayed above the table of contents list.",
      table: { category: "Content" },
    },
    compact: {
      control: "boolean",
      description: "Renders as a collapsible disclosure suitable for narrow viewports.",
      table: { category: "Appearance" },
    },
    defaultExpanded: {
      control: "boolean",
      description: "Initial expanded state when compact disclosure mode is enabled.",
      table: { category: "State" },
    },
    ariaLabel: {
      control: "text",
      description: "Accessible landmark label for the navigation list.",
      table: { category: "Accessibility" },
    },
    onSelect: {
      action: "selected",
      description: "Called with the item ID and metadata when a heading link is selected.",
      table: { category: "Events" },
    },
  },
  args: {
    items: defaultItems,
    activeId: "installation",
    title: "On this page",
    compact: false,
    defaultExpanded: true,
    ariaLabel: "Article table of contents",
  },
} satisfies Meta<typeof TableOfContents>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: function PlaygroundRender(args) {
    const baseActiveId = args.activeId ?? "installation";
    const [activeOverride, setActiveOverride] = useState<{
      readonly base: string;
      readonly value: string;
    }>({ base: baseActiveId, value: baseActiveId });
    const activeId = activeOverride.base === baseActiveId ? activeOverride.value : baseActiveId;
    const setActiveId = (nextId: string): void => {
      setActiveOverride({ base: baseActiveId, value: nextId });
    };

    return (
      <Surface padding="4" style={{ maxWidth: 320 }} tier="raised">
        <TableOfContents
          {...args}
          activeId={activeId}
          onSelect={(id, item) => {
            setActiveId(id);
            args.onSelect?.(id, item);
          }}
        />
      </Surface>
    );
  },
};

export const CompactCollapsibleDisclosure: Story = {
  render: function CompactCollapsibleDisclosureRender() {
    const [activeId, setActiveId] = useState("theme-tokens");

    return (
      <Surface padding="4" style={{ maxWidth: 360 }} tier="raised">
        <Stack gap="3">
          <Text size="sm">
            Compact mode renders a collapsible disclosure header suited for narrow viewports.
          </Text>
          <TableOfContents
            activeId={activeId}
            compact
            defaultExpanded={false}
            items={defaultItems}
            onSelect={(id) => {
              setActiveId(id);
            }}
            title="Jump to section"
          />
        </Stack>
      </Surface>
    );
  },
};

export const NestedDepthHierarchy: Story = {
  render: function NestedDepthHierarchyRender() {
    const [activeId, setActiveId] = useState("dark-mode");

    return (
      <Surface padding="4" style={{ display: "flex", gap: 24, maxWidth: 640 }} tier="raised">
        <Stack gap="2" style={{ flex: 1 }}>
          <Text size="md" weight="semibold">
            Active Heading: {activeId}
          </Text>
          <Text size="sm">
            Depth levels (H2, H3, H4) indent automatically to communicate document structure
            clearly.
          </Text>
        </Stack>
        <div style={{ width: 240 }}>
          <TableOfContents
            activeId={activeId}
            items={defaultItems}
            onSelect={(id) => {
              setActiveId(id);
            }}
            title="Contents"
          />
        </div>
      </Surface>
    );
  },
};
